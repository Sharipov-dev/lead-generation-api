---
id: TASK-10
title: Проверить Gemini Maps Grounding для сигнала replies
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T06:20:00Z'
updated_date: '2026-12-02T08:41:00Z'
labels:
  - research
milestone: m-0
dependencies: []
references:
  - docs/ROADMAP.md
ordinal: 10000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Сигнал replies (отвечает ли бизнес на отзывы) нельзя получить из Places API. Возможный источник — Gemini с Maps Grounding. Если не сработает, вопрос нужно скрыть в онбординге.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 На 10–20 местах проверено, возвращает ли Gemini Maps Grounding достоверную информацию об ответах на отзывы
- [x] #2 Записаны цена за место и ограничения условий использования
- [x] #3 Решение (используем или скрываем в онбординге) записано в docs/ROADMAP.md
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-02: ключ GEMINI_API_KEY (AI Studio) работает для обычных вызовов gemini-3.5-flash-lite, но инструменты google_maps и google_search отвечают 429 RESOURCE_EXHAUSTED. По прайсу Gemini API Grounding with Google Maps недоступен на Free tier (5000 бесплатных запросов в месяц только на Paid tier). Нужен платный тариф у проекта ключа (биллинг в AI Studio). Денег не потрачено.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Проверено на 15 местах (17 запросов Maps Grounding в бесплатных 5000, токены < $0.05 из кредитов). gemini-3.5-flash ходит в Maps, но карточка места не содержит отзывов и ответов владельца → UNKNOWN на всех 15. gemini-3.5-flash-lite в Maps не ходит и выдумывает ответ. Решение: сигнал replies скрыть в онбординге (записано в ROADMAP и docs/research/places-sample.md). Цена Maps Grounding: 5000/мес бесплатно, потом $14/1000.
<!-- SECTION:FINAL_SUMMARY:END -->
