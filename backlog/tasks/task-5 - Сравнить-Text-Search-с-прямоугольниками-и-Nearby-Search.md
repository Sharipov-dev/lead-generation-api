---
id: TASK-5
title: Сравнить Text Search с прямоугольниками и Nearby Search
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T06:20:00Z'
updated_date: '2026-12-02T07:41:00Z'
labels:
  - research
milestone: m-0
dependencies:
  - TASK-4
references:
  - docs/ROADMAP.md
ordinal: 5000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Мы выбрали Text Search с `locationRestriction`, потому что круги Nearby перекрываются и оставляют дыры. Но Text Search ранжирует по релевантности текста и может не вернуть часть мест, которые Nearby находит по типу. Нужно убедиться, что выбор не теряет бизнесы.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 На 1–2 ячейках из эксперимента сравнены наборы place_id от обоих методов
- [x] #2 Записано, сколько мест нашёл только один из методов и почему
- [x] #3 Вывод (оставляем Text Search или добавляем второй query_key) внесён в docs/ROADMAP.md
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Сравнили на 20 листьях Торонто (20 Nearby — в бесплатном лимите, 22 бесплатных Text). Text Search по прямоугольникам теряет ~7–8% мест относительно Nearby (15 из ~200). Но обход вторым типом ниши dental_clinic в 11 листьях дал 39 новых мест — больше, чем Nearby. Решение: основной метод — Text Search по всем типам/текстам ниши; Nearby не используем регулярно (платный, максимум 20 результатов, без страниц). Записано в ROADMAP и docs/research/places-grid-experiment.md.
<!-- SECTION:FINAL_SUMMARY:END -->
