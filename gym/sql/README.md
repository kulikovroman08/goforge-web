# GoForge SQL Lab — PostgreSQL 16

Первый блок: 10 упражнений на чтение данных. Сайт — условия и подсказки; выполнение и проверка — в настоящей PostgreSQL.

```sh
cd gym/sql
docker compose up -d --wait
python3 check.py --self-test
# сохранить собственный запрос в solution.sql
python3 check.py filter solution.sql
docker compose down -v
```

Docker Compose и Python 3 без сторонних зависимостей. Порт БД не публикуется. Учебная роль имеет SELECT на две таблицы, но это не песочница для чужого недоверенного SQL. Используйте только собственные запросы, в отдельном локальном контейнере. Не подключайте checker к рабочей базе.

Сравнение проверяет значения, число строк и порядок, но не оптимальность и не эквивалентность на всех возможных данных. Одна фиксированная база; дополнительные наборы и проверка изменений данных — отдельный этап. При изменении seed.sql пересоздайте учебную БД через docker compose down -v.

Источники: https://www.postgresql.org/docs/16/tutorial.html и https://www.postgresql.org/docs/16/sql-select.html.
