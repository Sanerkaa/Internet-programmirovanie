# Лабораторная №0.4 — React с нуля: Node.js, Vite, первый проект

Проект `shop-react/` — витрина «ТехноМаркет» на React 19 + Vite 8 (Node.js 24 LTS, npm 11).
История в `git log`: заготовка → витрина → по коммиту на каждый пункт самостоятельного задания.

## Запуск

```powershell
cd shop-react
npm install          # если нет папки node_modules
npm run dev          # http://localhost:5173
npm run lint         # oxlint, 0 ошибок и предупреждений
npm run build        # сборка в dist/
npm run preview      # http://localhost:4173 — просмотр сборки
```

## Что сделано (чек-лист)

- [x] Node.js v24.19.0, npm 11.17.0
- [x] Проект создан `npm create vite@latest shop-react -- --template react --no-immediate`
- [x] Демо-страница заменена витриной: `src/components/Header.jsx`, `ProductList.jsx`, `ProductCard.jsx`, данные в `src/data/products.js`
- [x] Карточки через `map` с `key={product.id}`; у товара без остатка «Нет в наличии» и неактивная кнопка
- [x] «В корзину» на `useState`, больше остатка положить нельзя
- [x] `npm run lint` без ошибок, `npm run build` проходит, `npm run preview` открывает сборку
- [x] Git: `node_modules` и `dist` не закоммичены, `package-lock.json` закоммичен
- [x] Самостоятельное задание 1–5:
  1. +4 товара, новая категория «Сетевое оборудование»
  2. `oldPrice` у трёх товаров: зачёркнутая старая цена и плашка «−N%» (`Math.round`)
  3. `Footer` с `shopName` и `year` («© 2026 ТехноМаркет»)
  4. В шапке «из них в наличии: N» (`filter(...).length`)
  5. Сортировка по возрастанию цены в `App` через `toSorted`

### Почему `toSorted`, а не `sort` (пункт 5)

`sort` сортирует массив **на месте** — меняет исходный массив и возвращает его же. Массив `products`
импортирован из модуля `products.js`: это один общий объект для всех, кто его импортирует.
`products.sort(...)` внутри компонента изменял бы общие данные при каждой отрисовке — те же данные,
что приходят как props, а props и внешние данные компонент менять не должен. `toSorted` возвращает
**новый** отсортированный массив и оставляет исходный нетронутым.

## Что показать преподавателю вживую

* Разница между «Исходным кодом страницы» (Ctrl+U: пустой `<div id="root"></div>`) и вкладкой Elements (вся разметка, созданная JavaScript).
* React Developer Tools: дерево App → Header, ProductList → ProductCard, props и state выбранной карточки.
* Часть 6 «Сломать и починить» — ошибки вносятся и исправляются на занятии.
