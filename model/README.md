# Modelo preditivo SSP-SP

## Previsão para dezembro de 2026

Foram lidas as três planilhas da pasta `dados SSP`. A análise considera o município de São Paulo e os boletins de ocorrência em vias públicas com data, horário e coordenadas utilizáveis. A identificação do boletim combina delegacia, ano e número. Quando há múltiplas linhas utilizáveis para o mesmo boletim, o processamento conserva uma única observação. O recorte geral usa as naturezas `ROUBO - OUTROS` e `FURTO - OUTROS` de 2026. O recorte de celulares usa as planilhas de 2025 e 2026 e os registros consumados cuja rubrica é roubo ou furto. Os recortes são calculados separadamente porque os boletins podem aparecer em ambos.

O modelo soma boletins por célula de 250 m, usando quatro intervalos de seis horas em dias úteis e quatro no fim de semana. As médias locais usam seis meses de histórico no recorte geral e nove no de celulares. A previsão pondera a própria célula (75%) e a média das oito vizinhas imediatas (25%). Os registros disponíveis até 31 de outubro alimentam a projeção de dezembro. Cada célula precisa de cinco ou mais boletins somados com suas vizinhas, nos três meses mais recentes de treino, para receber uma previsão. A vizinhança pode alcançar trechos próximos ao limite municipal.

O resultado fornece oito índices de intensidade prevista por célula. O índice 100 representa a média nas células cobertas para o mesmo recorte e horário. `bounds` contém a mediana e o percentil 85 para cada faixa. As chaves da grade seguem o formato `x,y`, com origem de latitude −23,55 e longitude −46,63. Consulte as constantes em `prever_ssp.py` para reproduzir a projeção e os limites de cada célula.

## Validação temporal

A seleção usou meses anteriores a agosto. Agosto e setembro de 2026 ficaram reservados para teste. Para prever agosto foram considerados registros feitos até junho. Para prever setembro, até julho. Cada teste comparou a projeção a ocorrências registradas até 14 dias após o fim do mês avaliado.

| Recorte | Boletins utilizáveis | Boletins de teste nas 20% áreas de maior intensidade prevista por horário | Referência de 3 meses |
| --- | ---: | ---: | ---: |
| Roubo e furto em via pública | 219.578 | 61,5% a 62,4% | 57,5% a 58,6% |
| Roubo e furto de celular em via pública | 220.189 | 68,1% a 68,9% | 61,9% a 62,0% |

As porcentagens se referem aos boletins em células cobertas. O desvio médio de Poisson ficou cerca de 24% abaixo da referência no recorte geral e 20% abaixo no de celulares. O arquivo `validacao-ssp.json` detalha as métricas, a cobertura de boletins no teste e a auditoria dos filtros.

O alvo dos testes é a concentração de boletins. A previsão de dezembro ainda depende de validação com boletins desse mês. A probabilidade de vitimização por trajeto exigiria também medidas de fluxo de pessoas ou veículos, além de informações sobre subnotificação e qualidade das coordenadas.

- [Dados e consultas SSP-SP](https://www.ssp.sp.gov.br/estatistica/consultas)
- [Notas técnicas SSP-SP](https://www.ssp.sp.gov.br/assets/download/Dados_Abertos.pdf)

## Reproduzir

Com Python 3.10 ou mais recente, instale as dependências e indique o diretório com `SPDadosCriminais_2026.xlsx`, `CelularesSubtraidos_2025.xlsx` e `CelularesSubtraidos_2026.xlsx`.

```bash
python3 -m pip install -r model/requirements.txt
python3 model/prever_ssp.py --dados "/caminho/dados SSP" --saida model
```

`previsoes-ssp.json` contém o mês de referência, limiares e índices espaciais agregados para cada recorte. `validacao-ssp.json` contém auditoria e métricas por mês. Os períodos seguem a ordem 00h–06h, 06h–12h, 12h–18h e 18h–00h, primeiro de segunda a sexta e depois no sábado e domingo.
