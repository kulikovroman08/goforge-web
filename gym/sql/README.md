# GoForge SQL Lab — PostgreSQL 16

30 заданий: 20 SQL-упражнений и 10 лабораторных экспериментов. Сайт — условия и подсказки; выполнение и проверка — в настоящей PostgreSQL.

```sh
cd gym/sql
docker compose up -d --wait
python3 check.py --self-test
# сохранить собственный запрос в solution.sql
python3 check.py filter solution.sql
docker compose down -v
```

Docker Compose и Python 3 без сторонних зависимостей. Порт БД не публикуется. Учебная роль имеет SELECT в основной базе; для задания на запись создаётся отдельная временная база с правами изменения таблиц, но это не песочница для чужого недоверенного SQL. Используйте только собственные запросы, в отдельном локальном контейнере. Не подключайте checker к рабочей базе.

Сравнение проверяет значения, число строк и порядок, но не оптимальность и не эквивалентность на всех возможных данных. Для чтения сравниваются строки; для записи проверяется состояние отдельной базы после выполнения решения. Проверка конечного состояния не доказывает атомарность, наличие явного BEGIN или отсутствие промежуточных состояний. Конкурентные проверки — следующий этап. При изменении seed.sql пересоздайте учебную БД через docker compose down -v.

Источники: https://www.postgresql.org/docs/16/tutorial.html и https://www.postgresql.org/docs/16/sql-select.html.

Источники для записи: https://www.postgresql.org/docs/16/sql-insert.html, https://www.postgresql.org/docs/16/tutorial-transactions.html, https://www.postgresql.org/docs/16/sql-savepoint.html.

## Индексы и конкурентность

`python3 experiments.py mvcc` запускает эксперимент в отдельной временной БД. Для всех экспериментов: `python3 check.py --self-test`. Индексы проверяются на выбранном плане, не на фиксированной задержке. В конкурентных сценариях используются независимые соединения. Это проверяемые демонстрации: прогноз пользователя не оценивается автоматически.

Источники: https://www.postgresql.org/docs/16/transaction-iso.html, https://www.postgresql.org/docs/16/explicit-locking.html, https://www.postgresql.org/docs/16/using-explain.html, https://www.postgresql.org/docs/16/indexes-multicolumn.html.
