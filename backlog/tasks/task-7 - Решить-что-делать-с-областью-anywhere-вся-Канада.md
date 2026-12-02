---
id: TASK-7
title: Решить, что делать с областью anywhere (вся Канада)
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
ordinal: 7000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Онбординг позволяет выбрать всю Канаду. Это тысячи ячеек и долгий обход, даже бесплатный, плюс дневные квоты Text Search. Решение лучше принимать на цифрах эксперимента.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 По данным эксперимента оценено число запросов и время обхода для всей Канады
- [x] #2 Принято решение: ограничить (например, топ-N городов), обходить постепенно или убрать вариант из онбординга
- [x] #3 Решение записано в docs/ROADMAP.md
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Оценка и предложение (anywhere = топ-N агломераций, обход по требованию) записаны в ROADMAP — ждёт решения владельца.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Решено: вариант anywhere (вся Канада) убираем, онбординг просит выбрать конкретную зону. Обход страны сеткой 5 км — сотни тысяч ячеек. Нужна правка онбординга во фронте и в DTO бэкенда — отдельной задачей по согласованию.
<!-- SECTION:FINAL_SUMMARY:END -->
