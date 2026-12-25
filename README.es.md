# ¿Puede una regresión logística cazar exoplanetas?

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25624621.svg)](https://doi.org/10.5281/zenodo.25624621)

**Probabilidades calibradas sobre 7.327 objetos reales de la misión Kepler de la NASA, y cuándo decir «no sé».**

Proyecto final de *Probability for AI*, un curso gratuito en línea impartido por
instructores de Stanford (otoño de 2026), por **Jefferson Alfredo Conza-Fajardo**.
*English version: [`README.md`](README.md).*
Archivado en Zenodo: para citar todas las versiones,
[10.5281/zenodo.25624621](https://doi.org/10.5281/zenodo.25624621); para esta versión
exacta (v1.0), [10.5281/zenodo.25624622](https://doi.org/10.5281/zenodo.25624622).

- 🌐 **Demo interactiva:** <https://jeffersonconza.github.io/pai/kepler/?lang=es>
- 📄 **Writeup de dos páginas (en inglés):** [`writeup/Kepler_Exoplanets_Calibration_Writeup.pdf`](writeup/Kepler_Exoplanets_Calibration_Writeup.pdf)
- 🎬 **Video de 60 segundos (en inglés, voz generada por IA):** [`video/kepler_project_60s.mp4`](video/kepler_project_60s.mp4)
- 🔮 **Predicciones congeladas** para 1.872 candidatos sin resolver: [`CANDIDATE_PREDICTIONS.md`](CANDIDATE_PREDICTIONS.md)
- 📊 **Revisión mensual automática:** [`reports/candidate_status.md`](reports/candidate_status.md)

## La pregunta

El tiempo de telescopio es escaso. Cuando Kepler detecta una caída en el brillo de
una estrella, ¿es un planeta o un falso positivo? Para decidir dónde apuntar un
telescopio no basta con «planeta» o «no planeta»: hacen falta probabilidades en las
que se pueda confiar. **¿Puede una regresión logística con cinco señales físicas del
tránsito dar probabilidades calibradas, y puede una zona de «no sé» ahorrar
observaciones de seguimiento?**

## Predicción antes de ver los datos

Escrita en [`PREDICTION.md`](PREDICTION.md) antes de descargar nada: *70% seguro* de
que el modelo de 5 variables superaría claramente al baseline, de que el radio del
planeta sería el parámetro negativo más fuerte y de que las probabilidades serían
algo sobreconfiadas en los extremos.

## Datos y modelo

- **Datos:** tabla acumulada KOI del NASA Exoplanet Archive, con 9.564 objetos. Se
  conservaron los CONFIRMED (2.746) y FALSE POSITIVE (4.581); se excluyeron 1.977
  CANDIDATE, 260 filas con valores faltantes o no positivos y las columnas que
  filtran la respuesta (`koi_score`, `koi_fpflag_*`).
- **Modelo:** cada objeto es un ensayo de Bernoulli, con
  P(planeta | x) = σ(θ₀ + θ₁x₁ + … + θ₅x₅), donde cada xⱼ es el log₁₀ de una señal
  física (período, duración, profundidad, radio y relación señal/ruido),
  estandarizado solo con estadísticas del entrenamiento. Parámetros por ascenso de
  gradiente sobre la log-verosimilitud promedio en base 10 (el *score*).
- **Conjunto de prueba bloqueado:** división 80/20 **por estrella anfitriona**
  (semilla 2026), abierto una sola vez, al final: 1.465 objetos.

## Resultados (conjunto de prueba bloqueado)

| Modelo | Score (log₁₀) | Exactitud (0,50) | Gap promedio |
|---|---:|---:|---:|
| Baseline | −0,284 | 64,0% | — |
| 2 variables | −0,244 | 62,7% | 14,5% |
| **5 variables** | **−0,217** | **71,8%** | **2,6%** |

- Intervalos bootstrap del 95% (1.000 remuestreos): exactitud 69,5% a 74,2%; score
  −0,228 a −0,207; gap promedio 2,3% a 5,3%.
- Regla de «no sé» (descartar si P ≤ 0,20, apuntar el telescopio si P ≥ 0,80): las
  observaciones desperdiciadas bajan de 40,3% a 24,5%; la zona de descarte tiene
  96,3% de falsos positivos; exactitud de 94,1% sobre los 508 objetos decididos.

## Qué no funcionó

- La sobreconfianza apareció solo en el extremo alto (60% a 100%); el tramo de 0% a
  10% quedó calibrado.
- El modelo de 2 variables mejoró el *score* pero perdió exactitud frente al
  baseline y quedó mal calibrado.
- El 65,3% de los objetos queda en «no sé»: cinco números resumen no reemplazan la
  revisión de la curva de luz.

## Seguimiento

El 24 de diciembre de 2026 se congelaron las predicciones del modelo para los 1.872
candidatos que la NASA aún no ha resuelto (huella SHA-256 en
[`CANDIDATE_PREDICTIONS.md`](CANDIDATE_PREDICTIONS.md)). Mi predicción: **70% seguro**
de que, en los candidatos que se resuelvan, el *score* del modelo seguirá superando
al baseline. Un workflow de GitHub lo revisa el día 1 de cada mes.

## Uso de IA y licencia

Usé Antigravity CLI y Claude Code; la pregunta, la predicción, la comparación de
modelos, la división del conjunto de prueba y la revisión final son mías. Detalle en
[`AI_USE.md`](AI_USE.md) (en inglés). Código bajo licencia MIT; writeup, figuras y
texto bajo CC BY 4.0; el video solo para ver; datos de dominio público del NASA
Exoplanet Archive.
