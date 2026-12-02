---
id: TASK-6
title: Сопоставить 55 индустрий онбординга с типами Places
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T06:20:00Z'
updated_date: '2026-12-02T07:40:00Z'
labels:
  - decision
milestone: m-0
dependencies: []
references:
  - docs/ROADMAP.md
ordinal: 6000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Поиск по `includedType` точнее и дешевле в обходе, но для части ниш подходящего типа Places нет. Для них нужен текстовый запрос, иначе ниша останется без результатов. От сопоставления зависят `query_key` в покрытии.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Для каждой из 55 индустрий указан тип Places или текстовый запрос
- [x] #2 Отмечены ниши, где нужны оба (тип и текст), чтобы не терять места
- [x] #3 Сопоставление лежит в репозитории в виде, пригодном для кода
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Индустрий 42, а не 55; во фронте хранится сама строка-лейбл, id нет. Черновик: docs/research/industry-place-types.json (+ .md): type 22, both 9, text 11; все типы проверены по Table A. general_contractor — только Table B. Ждёт ревью владельца по сомнительным случаям (Offices, Retail stores, Warehouses, Real estate дубли, Schools, Clinics).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Сопоставление 42 ниш с типами Places: docs/research/industry-place-types.json (+ .md). Активных 39: type 21, both 7, text 11. Offices и Warehouses — убрать; Real estate agencies слита с Real estate; Retail — только подтипы; Schools — частные, по тексту; Clinics — без doctor. Все типы проверены по Table A. Решения приняты автономно по предложениям, одобренным владельцем к исполнению. Остаётся: правка каталога ниш во фронте (по согласованию).
<!-- SECTION:FINAL_SUMMARY:END -->
