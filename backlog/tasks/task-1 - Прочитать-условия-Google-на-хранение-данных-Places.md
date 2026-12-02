---
id: TASK-1
title: Прочитать условия Google на хранение данных Places
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T06:20:00Z'
updated_date: '2026-12-02T06:31:00Z'
labels:
  - research
milestone: m-0
dependencies: []
references:
  - docs/ROADMAP.md
  - https://cloud.google.com/maps-platform/terms
priority: high
ordinal: 1000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Дизайн поиска держится на общем кэше `places`: данные места покупаем один раз и отдаём всем пользователям. Сколько этот кэш реально сэкономит, зависит от того, что и как долго Google разрешает хранить. По памяти, `place_id` можно хранить бессрочно, координаты до 30 дней, остальное строже, но это не проверено.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Записано, что можно хранить и сколько: place_id, координаты, остальные поля (название, телефон, сайт, рейтинг)
- [x] #2 Записано, можно ли хранить данные места, которое пользователь превратил в лид
- [x] #3 Вывод о сроке хранения `places.data` и частоте обновления внесён в docs/ROADMAP.md со ссылками на пункты условий
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Источники прочитаны 2026-12-02 (TOS 2026-08-26, SST 2026-11-24, POL 2026-11-09); ключевые цитаты перепроверены по тексту TOS. Итог: docs/research/google-places-terms.md, предупреждение в ROADMAP (этап 2).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Хранить можно только place_id (бессрочно) и координаты (до 30 дней). Название, адрес, телефон, сайт, рейтинг хранить нельзя — ни в общем кэше, ни у пользователя; экспорт в CSV нельзя. Общий кэш `places` из дизайна этапа 2 условиям не соответствует — нужно решение владельца. Риски: пункт про listings/directory service и запрет test/validate ИИ на данных Google — вопросы к юристу перечислены в документе.
<!-- SECTION:FINAL_SUMMARY:END -->
