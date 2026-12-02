---
id: TASK-19
title: 'Онбординг: каталог ниш по итогам TASK-6'
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T08:47:00Z'
updated_date: '2026-12-02T08:47:00Z'
labels:
  - onboarding
milestone: m-0
dependencies:
  - TASK-6
ordinal: 19000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Привести INDUSTRY_CATEGORIES и INDUSTRY_SUGGESTIONS во фронте к решениям TASK-6: убрать Offices и Warehouses, Real estate agencies слить с Real estate.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Offices и Warehouses убраны из каталога и подсказок
- [x] #2 Real estate agencies заменена на Real estate
- [x] #3 docs/research/industry-place-types.md отмечает, что каталог обновлён
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Во фронте INDUSTRY_CATEGORIES без Offices, Warehouses и Real estate agencies; в подсказках Offices заменены на Law firms и Accountants, Real estate agencies на Real estate. industries — свободные строки, старые профили читаются. Записано в docs/research/industry-place-types.md.
<!-- SECTION:FINAL_SUMMARY:END -->
