---
id: TASK-8
title: Решить, как оценивать размер бизнеса (sizes)
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T06:20:00Z'
updated_date: '2026-12-02T07:26:00Z'
labels:
  - decision
milestone: m-0
dependencies:
  - TASK-4
references:
  - docs/ROADMAP.md
ordinal: 8000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
В онбординге есть вопрос о размере бизнеса, но в Places такого поля нет. Либо оцениваем косвенно (число отзывов, число локаций), либо убираем вопрос, чтобы не обещать фильтр, который не работает.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 На данных эксперимента проверено, насколько число отзывов и локаций отличает малый бизнес от крупного
- [x] #2 Решение (эвристика или убрать вопрос) записано в docs/ROADMAP.md
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
По выборке из 279 мест (docs/research/places-sample.md): число отзывов зависит от ниши и отражает популярность, а не размер; эталона реального размера нет. Предложение в ROADMAP — ждёт решения владельца.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Решено: вопрос о размере заменяется на «популярность» — перцентиль числа отзывов внутри ниши и города (медиана отзывов у стоматологов 43, у кровельщиков 18, общие пороги не годятся). Нужна правка онбординга — отдельной задачей по согласованию.
<!-- SECTION:FINAL_SUMMARY:END -->
