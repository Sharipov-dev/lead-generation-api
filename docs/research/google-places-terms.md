# Условия Google: что можно хранить из Places API

_Проверено: 2026-12-02. Версии для не-EEA (Канада): Terms of Service от 2026-08-26, Service Specific Terms от 2026-11-24, политики Places от 2026-11-09._

Источники:
- TOS — https://cloud.google.com/maps-platform/terms
- SST — https://cloud.google.com/maps-platform/terms/maps-service-terms
- POL — https://developers.google.com/maps/documentation/places/web-service/policies
- PID — https://developers.google.com/maps/documentation/places/web-service/place-id

> **Решение владельца (2026-12-02):** данные мест храним в общем кэше, несмотря на эти ограничения. Риск блокировки ключа или аккаунта принят.

Это пересказ для инженерных решений, а не юридическое заключение. Спорные пункты перечислены в конце.

## Коротко

| Что | Хранить можно? | Срок | Основание |
|---|---|---|---|
| `place_id` | да | без ограничений; Google советует обновлять ID старше 12 месяцев (бесплатно, Place Details только с полем `id`) | SST §3, POL, PID |
| Координаты | да, временно | до 30 дней подряд, потом удалить | SST §15.3 |
| Название, адрес, телефон, сайт, рейтинг, число отзывов, типы, статус | **нет** | — | TOS 3.2.3(a)(iii), 3.2.3(b) |
| Повторно отдавать закэшированное другим пользователям | **нет** | — | TOS 3.2.3(a)(i), 3.2.3(b) |
| Данные места, которое пользователь сохранил как лид | **нет** отдельного исключения | — | исключение есть только для Autocomplete (POL) |
| Экспорт в CSV | **нет** | — | TOS 3.2.3(a): «export, extract… for use outside the Services» |

Цитаты:
- TOS 3.2.3(b): «Customer will not cache Google Maps Content except as expressly permitted under the Maps Service Specific Terms.»
- TOS 3.2.3(a): «Customer will not… (i) pre-fetch, index, store, reshare, or rehost Google Maps Content… (iii) copy and save business names, addresses, or user reviews.»
- SST §15.3: «Customer may temporarily cache latitude and longitude values from the Places API for up to 30 consecutive calendar days, after which Customer must delete the cached latitude and longitude values.»
- POL: «The place ID… is exempt from the caching restrictions. You can therefore store place ID values indefinitely.»

## Другие ограничения, которые касаются нас

- **Справочники и каталоги.** TOS 3.2.3(d)(iii): нельзя использовать Places «in a listings or directory service». Продукт должен давать «substantial, independent value» сверх сервисов Google.
- **Массовая выгрузка.** TOS 3.2.3(a)(ii) запрещает «bulk download» данных о местах.
- **Контент на основе данных Google.** TOS 3.2.3(c) запрещает создавать контент на основе Google Maps Content. В том числе (vii): нельзя использовать его, чтобы «train, test, validate or fine-tune» модели ИИ.
- **Точка в полигоне.** TOS 3.2.3(c)(iv) запрещает использовать координаты из Places для анализа «точка в полигоне». Фильтровать по области нужно параметрами самого API (`locationRestriction`), а не нашим кодом по координатам.
- **Атрибуция.** Без карты рядом с данными Google нужен логотип Google, в том же визуальном блоке (POL). Карта, если она есть, должна быть картой Google (SST §15.2). В наших условиях использования нужна ссылка на Google Maps Additional Terms и Google Privacy Policy (TOS 3.2.2(a)).
- **Без карты можно.** SST §15.1 разрешает показывать данные Places без карты Google.

## Что это значит для дизайна (этап 2)

1. В общих таблицах можно держать только `place_id`, а также координаты с датой получения, удаляемые через 30 дней. Таблицы `search_cells` и `cell_places` из дизайна этому соответствуют: в них только ID.
2. **Общий кэш `places` с названием, телефоном, сайтом и рейтингом, купленный один раз для всех пользователей, условиям не соответствует.** Эти поля нужно запрашивать у Google заново при каждом показе пользователю. Значит, платим за показ, а не за место.
3. В лиде пользователя можно хранить `place_id` и собственные данные пользователя: заметки, статус, историю контактов. Название и телефон показываем свежими из API.
4. Экспорта полей Google в CSV быть не может.
5. Сортировка по рейтингу и отзывам требует свежих данных при каждой выдаче. Анализ сайта, адрес которого получен из Google, и ИИ-оценка на данных Google — серая зона, см. ниже.

## Вопросы к юристу

- Считается ли сервис поиска лидов «listings or directory service» по TOS 3.2.3(d)(iii)?
- Можно ли хранить наши собственные выводы о сайте бизнеса (найден виджет записи, сайт устарел), если адрес сайта мы узнали из Places? Не будет ли это «content based on Google Maps Content»?
- Проверка ИИ-оценки на эталоне из мест Google — это запрещённое «test, validate» по 3.2.3(c)(vii) или нет?
- Считается ли кэшем хранение в памяти на время одного запроса, если оно длится секунды?
- Можно ли хранить данные, которые пользователь сам ввёл или подтвердил, например телефон после звонка?
- Отличаются ли условия при корпоративном договоре с Google или через реселлера?
