---
id: TASK-29
title: Извлечение сигналов с сайта
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T09:21:00Z'
updated_date: '2026-12-02T09:44:00Z'
labels:
  - backend
milestone: m-2
dependencies: []
priority: high
ordinal: 29000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Почты, соцсети, виджеты записи (Calendly, Booksy, Fresha, Jane, OpenTable, Square и др.), рекламные пиксели (Google Ads, Meta Pixel), видео, mobile viewport, год в подвале, движок сайта, очищенный текст для ИИ с оценкой токенов.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Каждый сигнал покрыт тестом
- [x] #2 Текст для ИИ ограничен по размеру
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Извлечение: почты, соцсети, виджеты записи (с generic), пиксели google_ads/gtm/meta/tiktok/linkedin, видео, viewport, год в подвале, движок, текст до 12k символов с оценкой токенов. 67 тестов на экстрактор.
<!-- SECTION:FINAL_SUMMARY:END -->
