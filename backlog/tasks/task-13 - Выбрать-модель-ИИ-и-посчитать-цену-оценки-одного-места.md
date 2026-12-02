---
id: TASK-13
title: Выбрать модель ИИ и посчитать цену оценки одного места
status: To Do
assignee: []
created_date: '2026-12-02T06:20:00Z'
updated_date: '2026-12-02T08:41:00Z'
labels:
  - research
milestone: m-0
dependencies:
  - TASK-11
  - TASK-12
references:
  - docs/ROADMAP.md
ordinal: 13000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
ИИ-оценка — самое дорогое звено воронки и функция тарифа. Нужно понять, какая модель даёт приемлемое качество и сколько стоит оценка одного места (общие факты о сайте + оценка под пользователя).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 На эталоне сравнены 2–3 модели по совпадению с ручной разметкой
- [ ] #2 Посчитана цена за место отдельно для анализа сайта (общий кэш) и для оценки под пользователя
- [ ] #3 Выбор модели и цифры записаны в docs/ROADMAP.md
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Заблокирована TASK-12 (нет эталонной разметки). Ключ GEMINI_API_KEY работает для gemini-3.5-flash-lite (обычные вызовы). Учесть: на Free tier Gemini API Google использует запросы для улучшения своих продуктов — для данных клиентов нужен Paid tier.

Из TASK-10: gemini-3.5-flash-lite может отвечать уверенно без данных (выдумал «владелец отвечает на отзывы» без обращения к Maps). При выборе модели проверять галлюцинации на вопросах, где ответа в тексте сайта нет.
<!-- SECTION:NOTES:END -->
