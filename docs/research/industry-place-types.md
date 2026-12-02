# Отрасли онбординга → типы Google Places API (New)

Данные: [`industry-place-types.json`](./industry-place-types.json).

## Источник

- Список типов: https://developers.google.com/maps/documentation/places/web-service/place-types (Table A, 478 типов; страница обновлена 2026-11-09). Проверено 2026-12-02.
- Каждый тип в `placeTypes` есть в Table A (сверено скриптом). Типы из Table B (например, `general_contractor`) в `includedType` не используются.
- Отрасли взяты из `INDUSTRY_CATEGORIES` во фронтенде (`src/modules/searchProfile/model/catalog.ts`). Всего их **42**, а не ~55. Отдельных id нет: в `industries` хранится сама подпись (например, `"Kitchen & bath showrooms"`), поэтому поле `industry` совпадает с `label`. На бэкенде (`save-step.dto.ts`) это свободные строки без закрытого списка.

## Стратегии

| Стратегия | Кол-во | Смысл |
|---|---|---|
| `type` | 22 | Есть точный тип: `includedType` + `strictTypeFiltering: true` |
| `both` | 9 | Тип есть, но он слишком узкий или широкий, либо многие бизнесы размечены иначе: запрос по типу плюс текстовые запросы |
| `text` | 11 | Подходящего типа нет: только `textQuery` |

Примечания по реализации:
- В Text Search `includedType` принимает один тип. Если типов несколько, нужен отдельный запрос на каждый (или Nearby Search с `includedTypes`, но без текста).
- `textQuery` в Text Search обязателен и для стратегии `type`. Можно передавать подпись отрасли (например, `"dentist"`); тип отфильтрует результат.
- Для `Orthodontists` лучше один запрос: `textQuery: "orthodontist"` + `includedType: "dentist"`.

## Таблица

| Отрасль | Стратегия | Типы | Текстовые запросы |
|---|---|---|---|
| Renovation contractors | text | — | renovation contractor; home renovation company; kitchen renovation; bathroom renovation; basement renovation |
| General contractors | text | — | general contractor; construction company; commercial contractor |
| Property managers | text | — | property management company; property manager; condominium management |
| Interior designers | text | — | interior designer; interior design studio |
| Architects | text | — | architect; architecture firm |
| Kitchen & bath showrooms | text | — | kitchen showroom; bathroom showroom; kitchen cabinet store; bathroom fixtures showroom |
| Offices | both | `corporate_office`, `coworking_space`, `business_center` | office; business office |
| Retail stores | both | `store`, `clothing_store`, `gift_shop`, `home_goods_store`, `shoe_store`, `jewelry_store` | retail store |
| Real estate agencies | type | `real_estate_agency` | — |
| Warehouses | text | — | warehouse; distribution center; logistics company |
| Schools | type | `school`, `primary_school`, `secondary_school` | — |
| Dentists | type | `dentist`, `dental_clinic` | — |
| Orthodontists | both | `dentist` | orthodontist |
| Restaurants | type | `restaurant` | — |
| Cafés | type | `cafe`, `coffee_shop` | — |
| Bakeries | type | `bakery`, `pastry_shop`, `cake_shop` | — |
| Plumbers | type | `plumber` | — |
| Electricians | type | `electrician` | — |
| Roofers | both | `roofing_contractor` | roof repair; roofing company |
| Landscaping | text | — | landscaping company; landscaper; lawn care service |
| Cleaning services | text | — | commercial cleaning service; janitorial service; house cleaning service |
| Law firms | type | `lawyer` | — |
| Accountants | type | `accounting` | — |
| Salons | type | `hair_salon`, `beauty_salon`, `nail_salon`, `hair_care` | — |
| Barbers | type | `barber_shop` | — |
| Gyms | type | `gym`, `fitness_center` | — |
| Yoga studios | type | `yoga_studio` | — |
| Physiotherapy | both | `physiotherapist` | physiotherapy clinic |
| Chiropractors | type | `chiropractor` | — |
| Veterinarians | type | `veterinary_care` | — |
| Auto repair | type | `car_repair` | — |
| Car dealers | type | `car_dealer` | — |
| Real estate | both | `real_estate_agency` | realtor; real estate agent |
| Hotels | type | `hotel`, `motel`, `extended_stay_hotel`, `resort_hotel` | — |
| Florists | type | `florist` | — |
| Med spas | both | `skin_care_clinic` | med spa; medical aesthetics clinic; laser skin clinic |
| Boutiques | both | `womens_clothing_store`, `clothing_store` | boutique; clothing boutique |
| Clinics | type | `medical_clinic`, `medical_center`, `doctor` | — |
| Daycares | both | `child_care_agency`, `preschool` | daycare; child care centre |
| Bars & nightclubs | type | `bar`, `night_club`, `pub` | — |
| Pawn shops | text | — | pawn shop |
| Cannabis stores | text | — | cannabis store; cannabis dispensary |

## Сомнительные случаи (на ревью продакт-оунеру)

1. **Подрядчики** (Renovation contractors, General contractors): `general_contractor` есть только в Table B, поэтому поиск идёт по тексту. Тип можно проверять в ответе, но фильтровать по нему в запросе нельзя.
2. **Offices**: слишком размытая категория. Небольшие офисы размечены по профессии (`lawyer`, `accounting`, `insurance_agency`), а не `corporate_office`. Нужно решить, кого мы на самом деле ищем.
3. **Retail stores**: `store` очень широкий тип, а набор подтипов выбран наугад. Стоит сузить.
4. **Warehouses**: `warehouse_store` означает магазины-склады вроде Costco, а не склады. Текстовый поиск по складам/логистике даст много шума.
5. **Real estate** и **Real estate agencies**: категории почти дублируют друг друга. Предлагаем объединить или считать Real estate = агентства + отдельные риелторы.
6. **Schools**: государственные школы управляются школьными советами (`school_district`). Нужно решить, кто клиент: сама школа или совет.
7. **Clinics**: тип `doctor` добавляет частнопрактикующих врачей. Убрать его, если нужны только клиники.
8. **Med spas**, **Physiotherapy**, **Daycares**: точного типа нет или он покрывает не всех. Полноту нужно проверить на реальных запросах в Торонто и Ванкувере.
9. **Boutiques**: типы одежды включают сетевые магазины. Полагаемся на фильтр `noChains`.
10. **Roofers**: часть кровельщиков размечена как `general_contractor`, поэтому добавлен текстовый запрос.

## Решения по спорным случаям (2026-12-02)

Применены в `industry-place-types.json`. У каждой ниши теперь есть поле `status`: `active`, `drop` (убрать из онбординга) или `merged` (слить с другой нишей, см. `mergedInto`).

| Ниша | Решение |
|---|---|
| Offices | **Убрать.** Мелкие офисы размечены в Google по профессии, а Law firms и Accountants уже есть отдельными нишами. |
| Retail stores | Только подтипы: `clothing_store`, `gift_shop`, `home_goods_store`, `shoe_store`, `jewelry_store`. Общий `store` убран. |
| Warehouses | **Убрать.** `warehouse_store` — это ритейл вроде Costco, а текстовый поиск даёт шум. |
| Real estate agencies | **Слить** с Real estate. |
| Schools | Только частные школы, поиск по тексту: «private school», «independent school». |
| Clinics | Тип `doctor` убран: он добавляет отдельных врачей. |

Каталог онбординга во фронте (`INDUSTRY_CATEGORIES`, `INDUSTRY_SUGGESTIONS`) приведён в соответствие 2026-12-02 (TASK-19): Offices и Warehouses убраны, Real estate agencies заменена на Real estate, в подсказках для клининга и трейдов Offices заменены на Law firms и Accountants.
