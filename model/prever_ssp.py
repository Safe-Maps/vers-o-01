"""Gera previsões agregadas a partir das três planilhas locais da SSP-SP."""
import argparse
from collections import Counter
from datetime import date, time as clock_time, timedelta
from functools import lru_cache
import json
import math
from pathlib import Path
import re
import xml.etree.ElementTree as ET
from zipfile import ZipFile

import numpy as np

ROOT = Path(__file__).resolve().parent
EPOCH = date(1899, 12, 30)
LAT, LNG = -23.55, -46.63
DY, DX = 111195, 111195 * math.cos(math.radians(LAT))
SIZE = 250
CELL = ('sheet3', 'D F G M N P S X AA AE AG AM AN BC')
GENERAL = ('sheet2', 'C F E H I G J X V K U P Q AD')
CELL_RE = re.compile(rb'<c r="([A-Z]+)[0-9]+"([^>]*)>([^<]*(?:<(?!/c>)[^<]*)*)</c>')
VALUE_RE = re.compile(rb'<v>([^<]+)</v>|<t[^>]*>([^<]+)</t>')


def xlsx_rows(path, sheet, columns):
    with ZipFile(path) as archive:
        strings = [''.join(el.text or '' for el in item.iter() if el.tag.endswith('}t'))
                   for item in ET.fromstring(archive.read('xl/sharedStrings.xml'))]
        column_re = re.compile(CELL_RE.pattern.replace(b'([A-Z]+)', b'(' + b'|'.join(columns) + b')'))
        remainder = b''
        with archive.open(f'xl/worksheets/{sheet}.xml') as stream:
            while chunk := stream.read(2 ** 20):
                *rows, remainder = (remainder + chunk).split(b'</row>')
                for row in rows:
                    values = {}
                    for col, attributes, inner in column_re.findall(row):
                        match = VALUE_RE.search(inner)
                        if match:
                            value = match[1] or match[2]
                            values[col] = strings[int(value)] if b't="s"' in attributes else value.decode()
                    yield [values.get(col, '') for col in columns]


@lru_cache(maxsize=4096)
def day(value):
    try:
        result = EPOCH + timedelta(days=int(float(value)))
    except (ValueError, OverflowError):
        try:
            result = date.fromisoformat(value[:10])
        except ValueError:
            return None
    return result if 2025 <= result.year <= 2026 else None


def period(time, label):
    try:
        seconds = round(float(time) * 86400)
        if 0 <= seconds < 86400:
            return seconds // 21600
    except (ValueError, OverflowError):
        try:
            return clock_time.fromisoformat(time).hour // 6
        except ValueError:
            pass
    label = label.casefold()
    for index, part in enumerate(('madrugada', 'manh', 'tarde', 'noite')):
        if part in label:
            return index
    return None


def month(day):
    return day.year * 12 + day.month - 1


def month_start(index):
    return date(index // 12, index % 12 + 1, 1)


def extract(folder, mobile):
    records = {}
    latest = date.min
    audit = Counter()
    if mobile:
        files = [(f'CelularesSubtraidos_{year}.xlsx', *CELL) for year in (2025, 2026)]
    else:
        files = [('SPDadosCriminais_2026.xlsx', sheet, GENERAL[1]) for sheet in ('sheet2', 'sheet3')]
    for name, sheet, columns in files:
        for station, year, number, occurrence, time, registered, label, status, rubric, place, city, lat, lng, ibge in xlsx_rows(
            folder / name, sheet, columns.encode().split()
        ):
            audit['linhas'] += 1
            release = day(registered)
            if release:
                latest = max(latest, release)
            capital = ibge in ('3550308', '3550308.0') or (
                ibge in ('', 'NULL', '0') and city in ('S.PAULO', 'SÃO PAULO', 'SAO PAULO')
            )
            if not capital or place.casefold() != 'via pública':
                continue
            qualifying = (status == 'CONSUMADO' and rubric.startswith(('Roubo ', 'Furto '))
                          if mobile else status in ('ROUBO - OUTROS', 'FURTO - OUTROS'))
            if not qualifying:
                continue
            occurred = day(occurrence)
            if not occurred or not release or release < occurred or (not mobile and occurred.year != 2026):
                audit['linha_data_invalida'] += 1
                continue
            if not station or not number or not year or 'NULL' in (station, number, year):
                audit['linha_identificador_invalido'] += 1
                continue
            key = (station, year.removesuffix('.0'), number)
            if key not in records:
                records[key] = None
            try:
                y, x = float(lat), float(lng)
            except ValueError:
                continue
            if not (-24.02 <= y <= -23.32 and -46.86 <= x <= -46.34):
                continue
            block = period(time, label)
            if block is None:
                audit['linha_sem_horario'] += 1
                continue
            cell = (math.floor((x - LNG) * DX / SIZE), math.floor((y - LAT) * DY / SIZE))
            item = (release, occurred, cell, block + 4 * (occurred.weekday() >= 5))
            if records[key] is None or item < records[key]:
                records[key] = item
        print(name, sheet, audit['linhas'], flush=True)
    audit['boletins_no_recorte'] = len(records)
    usable = [row for row in records.values() if row is not None]
    audit['boletins_utilizaveis'] = len(usable)
    return usable, latest, audit


PAD = 240
SHAPE = (8, 2 * PAD, 2 * PAD)
MODELS = (
    ('média local de 3 meses', 3, 0),
    ('média local de 6 meses', 6, 0),
    ('média local de 6 meses com vizinhança', 6, 0.25),
    ('média local de 9 meses com vizinhança', 9, 0.25),
)


def days_by_group(index):
    start, end = month_start(index), month_start(index + 1)
    weekdays = sum((start + timedelta(days=n)).weekday() < 5 for n in range((end - start).days))
    return np.array([weekdays] * 4 + [(end - start).days - weekdays] * 4)[:, None, None]


def neighborhood(values):
    padded = np.pad(values, ((0, 0), (1, 1), (1, 1)))
    return sum(padded[:, dy:dy + SHAPE[1], dx:dx + SHAPE[2]]
               for dy in range(3) for dx in range(3))


def training(rows, first, target):
    cutoff = target - 1
    end = month_start(cutoff)
    counts = {index: np.zeros(SHAPE, dtype=np.float32) for index in range(first, cutoff)}
    for release, occurred, (x, y), block in rows:
        index = month(occurred)
        if first <= index < cutoff and release < end:
            counts[index][block, y + PAD, x + PAD] += 1
    return counts


def predict(counts, target, model):
    _, window, blend = model
    periods = [index for index in counts if index >= target - 1 - window]
    total = sum(counts[index] for index in periods)
    days = sum(days_by_group(index) for index in periods)
    # Coverage uses evidence in all time blocks within a 3 × 3 cell neighborhood.
    support = neighborhood(total.sum(axis=0, keepdims=True).repeat(8, axis=0))[0] >= 5
    local = total / days
    if blend:
        local = (1 - blend) * local + blend * (neighborhood(local) - local) / 8
    return np.maximum(local * days_by_group(target), 0.01), support


def measure(rows, prediction, support, target, latest):
    observed = np.zeros(SHAPE, dtype=np.float32)
    deadline = min(latest, month_start(target + 1) + timedelta(days=13))
    for release, occurred, (x, y), block in rows:
        if month(occurred) == target and release <= deadline:
            observed[block, y + PAD, x + PAD] += 1
    expected, actual = prediction[:, support], observed[:, support]
    positive = actual > 0
    loss = expected - actual
    loss[positive] += actual[positive] * np.log(actual[positive] / expected[positive])
    hotspot_share = []
    for est, real in zip(expected, actual):
        k = max(1, math.ceil(0.2 * len(est)))
        # Ties share the remaining places so arbitrary cell order cannot change the metric.
        cutoff = np.partition(est, -k)[-k]
        above, tie = est > cutoff, est == cutoff
        hotspot_share.append(real[above].sum() + real[tie].sum() * (k - above.sum()) / tie.sum())
    return {
        'mes': month_start(target).isoformat()[:7],
        'desvio_poisson': round(float(2 * loss.mean()), 5),
        'mae': round(float(np.abs(actual - expected).mean()), 5),
        'captura_top20': round(float(sum(hotspot_share) / actual.sum()), 5),
        'cobertura_eventos': round(float(actual.sum() / observed.sum()), 5),
        'eventos': int(observed.sum()),
    }


def fit(rows, latest, audit, start):
    first = month(start)
    # Use a 14-day maturation interval for evaluation and a strict registration cutoff for training.
    last_test = month(latest - timedelta(days=14)) - 1
    forecast_month = month(latest) + 2
    if (last_test - first) < 6 or latest.day < 25:
        raise ValueError(f'Histórico insuficiente ou último mês incompleto até {latest}.')
    validation = []
    for target in range(first + 4, last_test - 1):
        counts = training(rows, max(first, target - 10), target)
        # Model comparisons use common support from the three most recent months.
        _, support = predict(counts, target, MODELS[0])
        validation.append([measure(rows, predict(counts, target, model)[0], support, target, latest)
                           for model in MODELS])
    losses = [np.mean([fold[i]['desvio_poisson'] for fold in validation]) for i in range(len(MODELS))]
    selected = min(range(len(MODELS)), key=losses.__getitem__)
    tests = []
    for target in (last_test - 1, last_test):
        counts = training(rows, max(first, target - 10), target)
        baseline, support = predict(counts, target, MODELS[0])
        prediction, _ = predict(counts, target, MODELS[selected])
        tests.append({'modelo': measure(rows, prediction, support, target, latest),
                      'referencia': measure(rows, baseline, support, target, latest)})
    counts = training(rows, max(first, forecast_month - 10), forecast_month)
    _, support = predict(counts, forecast_month, MODELS[0])
    prediction, _ = predict(counts, forecast_month, MODELS[selected])
    rates = prediction[:, support]
    benchmarks = rates.mean(axis=1)
    scores = (rates / benchmarks[:, None] * 100).round(1)
    bounds = np.quantile(scores, [0.50, 0.85], axis=1).T.round(1)
    y, x = np.nonzero(support)
    grid = {f'{col - PAD},{row - PAD}': values.tolist()
            for row, col, values in zip(y, x, scores.T)}
    summary = {
        'inicio': start.isoformat()[:7],
        'ultimo_registro': latest.isoformat(),
        'mes_previsto': month_start(forecast_month).isoformat()[:7],
        'modelo': MODELS[selected][0],
        'auditoria': dict(audit),
        'celulas_cobertas': len(grid),
        'validacao': {model[0]: round(float(loss), 5) for model, loss in zip(MODELS, losses)},
        'teste': tests,
    }
    return {'month': summary['mes_previsto'], 'bounds': bounds.tolist(), 'grid': grid}, summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dados', type=Path, required=True)
    parser.add_argument('--saida', type=Path, default=ROOT)
    args = parser.parse_args()
    write_models(extract(args.dados, False), extract(args.dados, True), args.saida)


def write_models(general, mobile, output_dir):
    models, summaries = {}, {}
    for key, data, start in [('geral', general, date(2026, 1, 1)), ('celular', mobile, date(2025, 1, 1))]:
        models[key], summaries[key] = fit(*data, start)
    output_dir.mkdir(parents=True, exist_ok=True)
    with (output_dir / 'previsoes-ssp.json').open('w', encoding='utf-8') as output:
        json.dump(models, output, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
        output.write('\n')
    (output_dir / 'validacao-ssp.json').write_text(
        json.dumps(summaries, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
    )
    print(json.dumps(summaries, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
