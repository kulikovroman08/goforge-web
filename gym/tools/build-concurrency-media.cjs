// Deterministic theory media generator. Node >= 18, no npm dependencies.
// Usage: node gym/tools/build-concurrency-media.cjs /path/to/IBMPlexMono-Regular.ttf
// Font: IBM Plex Mono Regular, SIL OFL, https://github.com/google/fonts/tree/main/ofl/ibmplexmono
// The font is an external input; the repository contains only rendered media.
'use strict';
const W=600,H=300;
const palette=[
 [14,22,37],[18,31,49],[54,81,106],[229,238,248],
 [131,212,255],[95,223,177],[255,209,139],[165,183,205],
 [41,58,77],[86,111,135],[103,135,156],[107,149,139],
 [151,135,108],[47,73,82],[39,64,76],[115,132,151]
];
const specs=[
 {id:'backend',title:'Зачем нужны горутины',alt:'Последовательные запросы и независимый конкурентный запуск. Если нужны оба результата, их следует дождаться.',frames:[
  {nodes:[['G1','Профили','выполняется',4],['G1','Настройки','ещё не начаты',7]],links:['arrow'],code:'loadProfiles()',note:'Обычный вызов: настройки ждут завершения профилей.'},
  {nodes:[['G2','Профили','независимый I/O',4],['G1','Настройки','независимый I/O',4]],links:['none'],code:'go loadProfiles(); loadSettings()',note:'Операции могут перекрываться по времени.'},
  {nodes:[['G2','Профили','результат готов',5],['G1','Настройки','результат готов',5],['Ответ','Оба результата','синхронизация',6]],links:['none','arrow'],code:'// Дождись обоих результатов',note:'Если ответ зависит от обеих операций, нужен join.'}]},
 {id:'process',title:'Процесс, поток и горутина',alt:'Горутины работают на потоках ОС в одном процессе и могут обращаться к общей памяти.',frames:[
  {nodes:[['Процесс','Go-программа','адресное пространство',4],['Поток M1','Планируется ОС','выполняет код',7],['Горутина G1','Стек G1','работает на M1',5]],links:['arrow','arrow'],code:'func main() { ... }',note:'Процесс содержит потоки; runtime управляет G.'},
  {nodes:[['Поток M1','G1 выполняется','G2 готова',4],['Общая куча','Доступна G1 и G2','нужна синхронизация',6]],links:['bi'],code:'go work()',note:'У горутин свои стеки, но доступная куча общая.'},
  {nodes:[['Поток M1','G2 выполняется','G1 ждёт',4],['Поток M2','G3 выполняется','в том же процессе',5]],links:['none'],code:'// Число G != числу M',note:'Много горутин могут использовать меньше потоков.'}]},
 {id:'parallel',title:'Concurrency и Parallelism',alt:'На одном ядре G1 и G2 могут чередоваться; на двух — выполняться одновременно.',frames:[
  {nodes:[['Ядро 1','G1 выполняется','G2 готова',4],['Ядро 2','Нет исполнения','один активный P',7]],links:['none'],code:'go workA(); go workB()',note:'Конкурентные работы не обязаны идти одновременно.'},
  {nodes:[['Ядро 1','G2 выполняется','G1 ждёт',5],['Ядро 2','Нет исполнения','один активный P',7]],links:['none'],code:'// Возможное чередование G1 и G2',note:'На одном ядре работа может переключаться.'},
  {nodes:[['Ядро 1','G1 выполняется','P1 + M1',4],['Ядро 2','G2 выполняется','P2 + M2',5]],links:['none'],code:'// При наличии двух P и ресурсов',note:'Параллелизм: фактическое одновременное исполнение.'}]},
 {id:'call',title:'Обычный вызов и go',alt:'Обычный вызов выполняет work в текущей горутине; go создаёт новую и не ждёт завершения.',frames:[
  {nodes:[['G1','work()','выполняет тело',4],['G1','Следующая строка','ещё не достигнута',7]],links:['arrow'],code:'work(); next()',note:'next() начнётся только после возврата work().'},
  {nodes:[['G1','go work()','запускает G2',4],['G2','work()','готова к запуску',6]],links:['arrow'],code:'go work(); next()',note:'go создаёт конкурентный вызов; ожидания нет.'},
  {nodes:[['G1','next()','может продолжить',5],['G2','work()','может выполняться',4]],links:['none'],code:'// Порядок выполнения не гарантирован',note:'Один из возможных сценариев планирования.'}]},
 {id:'gmp',title:'Планировщик Go: G, M, P',alt:'P содержит готовые G, M с P исполняет одну G; планировщик может выбрать следующую.',frames:[
  {nodes:[['P1','Очередь: G2, G3','готовые G',6],['M1 + P1','G1','выполняется',4]],links:['arrow'],code:'go work()',note:'G — горутина, M — поток ОС, P — ресурс runtime.'},
  {nodes:[['P1','Очередь: G3','G2 выбрана',6],['M1 + P1','G2','выполняется',5]],links:['arrow'],code:'// M с P выполняет Go-код',note:'G1 уступила исполнение; runtime выбрал готовую G2.'},
  {nodes:[['P1','Очередь пуста','G3 выбрана',7],['M1 + P1','G3','выполняется',5]],links:['arrow'],code:'// Возможный порядок, не контракт Go',note:'В реальности есть и глобальные очереди, и другие P.'}]},
 {id:'callback',title:'Функция как значение',alt:'Передача work не выполняет тело. Выражение go work() запускает вызов в отдельной горутине.',frames:[
  {nodes:[['G1','work func()','значение функции',4],['Callback','Тело work','не вызвано',7]],links:['arrow'],code:'StartBackgroundWork(work)',note:'work передаётся как аргумент, без скобок вызова.'},
  {nodes:[['G1','go work()','вычисляет функцию',4],['G2','Callback','готова к исполнению',6]],links:['arrow'],code:'go work()',note:'Скобки означают вызов переданной функции.'},
  {nodes:[['G1','Возврат','не ждёт G2',5],['G2','Тело work','выполняет callback',4]],links:['none'],code:'StartBackgroundWork(func() { work() })',note:'Именованная и анонимная функции подходят.'}]},
 {id:'lifecycle',title:'Жизненный цикл горутины',alt:'Горутина становится готовой, выполняется, ждёт канал, возобновляется и завершается.',frames:[
  {nodes:[['G2','Runnable','готова',6],['Планировщик','Выбирает G2','передаёт исполнение',4]],links:['arrow'],code:'go func() { <-ready; work() }()',note:'После запуска G2 доступна планировщику.'},
  {nodes:[['G2','Waiting','ожидает чтение',6],['Канал ready','Нет сигнала','операция блокируется',7]],links:['arrow'],code:'<-ready',note:'Ожидающая G не обязана удерживать поток ОС.'},
  {nodes:[['Канал ready','Сигнал доступен','канал закрыт',5],['G2','Running','продолжает work()',4]],links:['arrow'],code:'close(ready)',note:'Событие позволяет ожидающей G продолжить.'},
  {nodes:[['G2','Done','тело вернулось',5],['G1','Продолжает','если программа жива',4]],links:['none'],code:'// Возврат из main завершает программу',note:'Отмена context не уничтожает горутину автоматически.'}]},
 {id:'sync',title:'Синхронизация вместо Sleep',alt:'G1 ожидает done; G2 закрывает канал после работы; G1 получает сигнал и продолжает.',frames:[
  {nodes:[['G1','<-done','ожидает',6],['Канал done','Открыт','сигнала нет',7],['G2','work()','выполняется',4]],links:['arrow','none'],code:'<-done',note:'Ожидание связано с событием, а не с задержкой.'},
  {nodes:[['G2','work завершена','закрывает done',5],['Канал done','Закрыт','сигнал завершения',5],['G1','Runnable','может продолжить',6]],links:['arrow','arrow'],code:'defer close(done)',note:'Закрытие канала разблокирует ожидающее чтение.'},
  {nodes:[['G1','Следующая строка','получен сигнал',5],['G2','Завершена','работа окончена',7]],links:['none'],code:'// Не добавляй Sleep или Wait внутрь запуска',note:'В StartBackgroundWork ожидание остаётся снаружи.'}]},
 {id:'production',title:'Фоновая работа в production',alt:'Управляемая очередь и worker: приём задачи, обработка, остановка приёма и ожидание завершения.',frames:[
  {nodes:[['Запрос','Принимает задачу','явный контракт',4],['Очередь','Лимит','контроль нагрузки',6],['Worker','Готов','владелец работы',5]],links:['arrow','arrow'],code:'// admission + bounded queue',note:'Не создавай неограниченные горутины на каждый запрос.'},
  {nodes:[['Запрос','Ответ отправлен','не владеет worker',7],['Worker','Обработка','ошибки и отмена',4]],links:['none'],code:'// Отдельный жизненный цикл worker',note:'Контекст запроса может быть отменён после ответа.'},
  {nodes:[['Сервис','Stop admission','новые задачи не берём',6],['Worker','Завершает работу','или реагирует на отмену',4],['Сервис','Wait','ожидание окончания',5]],links:['arrow','arrow'],code:'// Graceful shutdown',note:'Для надёжной доставки нужен устойчивый механизм.'}]},
 {id:'practice',title:'Практика: StartBackgroundWork',alt:'Передаём callback, запускаем ровно один конкурентный вызов, возвращаемся без ожидания.',frames:[
  {nodes:[['G1','StartBackgroundWork','получает work',4],['G2','Ещё нет','callback не вызван',7]],links:['none'],code:'func StartBackgroundWork(work func()) {',note:'Контракт: work не nil, вызвать ровно один раз.'},
  {nodes:[['G1','Запуск','создаёт G2',4],['G2','Runnable','work() готова',6]],links:['arrow'],code:'    // Запусти work конкурентно',note:'Выбери ключевое слово для конкурентного вызова.'},
  {nodes:[['G1','Возврат','без ожидания',5],['G2','work()','может выполняться',4]],links:['none'],code:'}',note:'Не добавляй ожидание или повторный вызов.'}]}
];
specs.push(...[
  {
    "id": "done-signal",
    "title": "Зачем ждать завершения фоновой операции",
    "alt": "Зачем ждать завершения фоновой операции: Запуск возвращает канал без ожидания. Ожидание можно отложить до нужного момента. Чтение продолжится после закрытия канала.",
    "frames": [
      {
        "nodes": [
          [
            "G1",
            "Запускает работу",
            "получает done",
            4
          ],
          [
            "G2",
            "work()",
            "выполняется",
            6
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "done := RunWithDone(work)",
        "note": "Запуск возвращает канал без ожидания."
      },
      {
        "nodes": [
          [
            "G1",
            "Другая работа",
            "может продолжить",
            5
          ],
          [
            "G2",
            "work()",
            "ещё выполняется",
            4
          ]
        ],
        "links": [
          "none"
        ],
        "code": "// Другие операции",
        "note": "Ожидание можно отложить до нужного момента."
      },
      {
        "nodes": [
          [
            "G1",
            "<-done",
            "ждёт завершения",
            6
          ],
          [
            "G2",
            "close(done)",
            "сигнал завершения",
            5
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "<-done",
        "note": "Чтение продолжится после закрытия канала."
      }
    ]
  },
  {
    "id": "done-channel",
    "title": "Что такое канал и chan struct{}",
    "alt": "Что такое канал и chan struct{}: Nil-канал не подходит для сигнала завершения. Канал создан; полезная нагрузка не нужна. В этом контракте никто не отправляет значения.",
    "frames": [
      {
        "nodes": [
          [
            "done",
            "nil",
            "не создан",
            7
          ],
          [
            "G1",
            "<-done",
            "блокируется",
            6
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "var done chan struct{}",
        "note": "Nil-канал не подходит для сигнала завершения."
      },
      {
        "nodes": [
          [
            "G1",
            "make(...)",
            "создаёт канал",
            4
          ],
          [
            "done",
            "Открыт",
            "без буфера",
            5
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "done := make(chan struct{})",
        "note": "Канал создан; полезная нагрузка не нужна."
      },
      {
        "nodes": [
          [
            "done",
            "Открыт",
            "значений нет",
            4
          ],
          [
            "G1",
            "<-done",
            "ждёт close",
            6
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "<-done",
        "note": "В этом контракте никто не отправляет значения."
      }
    ]
  },
  {
    "id": "done-blocking",
    "title": "Блокирующее чтение и планировщик",
    "alt": "Блокирующее чтение и планировщик: Открытый пустой канал блокирует чтение. Блокировка G не означает блокировку всех потоков. Планировщик сможет возобновить G1.",
    "frames": [
      {
        "nodes": [
          [
            "G1",
            "<-done",
            "waiting",
            6
          ],
          [
            "done",
            "Открыт",
            "пустой",
            7
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "<-done",
        "note": "Открытый пустой канал блокирует чтение."
      },
      {
        "nodes": [
          [
            "G1",
            "Waiting",
            "не исполняет код",
            7
          ],
          [
            "G2",
            "work()",
            "running",
            4
          ]
        ],
        "links": [
          "none"
        ],
        "code": "// Runtime выполняет другие G",
        "note": "Блокировка G не означает блокировку всех потоков."
      },
      {
        "nodes": [
          [
            "done",
            "Закрыт",
            "чтение готово",
            5
          ],
          [
            "G1",
            "Runnable",
            "может продолжить",
            4
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "close(done)",
        "note": "Планировщик сможет возобновить G1."
      }
    ]
  },
  {
    "id": "done-close",
    "title": "Как работает close: сигнал всем",
    "alt": "Как работает close: сигнал всем: Несколько горутин ждут один канал. Закрытие не требует готового получателя. Все ожидающие чтения становятся готовы.",
    "frames": [
      {
        "nodes": [
          [
            "G1 и G3",
            "<-done",
            "оба ждут",
            6
          ],
          [
            "done",
            "Открыт",
            "сигнала нет",
            7
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "<-done",
        "note": "Несколько горутин ждут один канал."
      },
      {
        "nodes": [
          [
            "G2",
            "close(done)",
            "закрывает один раз",
            5
          ],
          [
            "done",
            "Закрыт",
            "сигнал всем",
            5
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "close(done)",
        "note": "Закрытие не требует готового получателя."
      },
      {
        "nodes": [
          [
            "G1",
            "ok = false",
            "может продолжить",
            5
          ],
          [
            "G3",
            "ok = false",
            "может продолжить",
            5
          ]
        ],
        "links": [
          "none"
        ],
        "code": "_, ok := <-done",
        "note": "Все ожидающие чтения становятся готовы."
      }
    ]
  },
  {
    "id": "done-closure",
    "title": "Анонимная функция и захват переменных",
    "alt": "Анонимная функция и захват переменных: Обёртка захватывает done и work. Переменные доступны после возврата G1. Ответственность за сигнал принадлежит G2.",
    "frames": [
      {
        "nodes": [
          [
            "G1",
            "done, work",
            "локальные значения",
            4
          ],
          [
            "Замыкание",
            "func() { ... }",
            "видит переменные",
            6
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "go func() { ... }()",
        "note": "Обёртка захватывает done и work."
      },
      {
        "nodes": [
          [
            "G1",
            "return done",
            "без ожидания",
            5
          ],
          [
            "G2",
            "Замыкание",
            "выполняет тело",
            4
          ]
        ],
        "links": [
          "none"
        ],
        "code": "// G2 использует done и work",
        "note": "Переменные доступны после возврата G1."
      },
      {
        "nodes": [
          [
            "G2",
            "work()",
            "один вызов",
            4
          ],
          [
            "done",
            "Сигнал",
            "закроет G2",
            6
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "work()",
        "note": "Ответственность за сигнал принадлежит G2."
      }
    ]
  },
  {
    "id": "done-defer",
    "title": "Почему defer close(done) ставим до work()",
    "alt": "Почему defer close(done) ставим до work(): Регистрация defer не закрывает канал сразу. До возврата work сигнал не приходит. Закрытие происходит при выходе из обёртки.",
    "frames": [
      {
        "nodes": [
          [
            "G2",
            "defer close",
            "зарегистрирован",
            6
          ],
          [
            "done",
            "Открыт",
            "пока не закрыт",
            4
          ]
        ],
        "links": [
          "none"
        ],
        "code": "defer close(done)",
        "note": "Регистрация defer не закрывает канал сразу."
      },
      {
        "nodes": [
          [
            "G2",
            "work()",
            "выполняется",
            4
          ],
          [
            "done",
            "Открыт",
            "сигнала ещё нет",
            7
          ]
        ],
        "links": [
          "none"
        ],
        "code": "work()",
        "note": "До возврата work сигнал не приходит."
      },
      {
        "nodes": [
          [
            "G2",
            "Выход из func",
            "выполняет defer",
            5
          ],
          [
            "done",
            "Закрыт",
            "сигнал готов",
            5
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "// Выполняется close(done)",
        "note": "Закрытие происходит при выходе из обёртки."
      }
    ]
  },
  {
    "id": "done-direction",
    "title": "Направленные каналы и владение",
    "alt": "Направленные каналы и владение: Внутри у владельца двунаправленный канал. Направление ограничено типом результата. Получатель не может закрыть receive-only канал.",
    "frames": [
      {
        "nodes": [
          [
            "Владелец G2",
            "chan struct{}",
            "может закрыть",
            4
          ],
          [
            "done",
            "Один канал",
            "общий объект",
            5
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "done := make(chan struct{})",
        "note": "Внутри у владельца двунаправленный канал."
      },
      {
        "nodes": [
          [
            "G1",
            "<-chan struct{}",
            "только чтение",
            5
          ],
          [
            "done",
            "Тот же канал",
            "не копия буфера",
            4
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "return done",
        "note": "Направление ограничено типом результата."
      },
      {
        "nodes": [
          [
            "G1",
            "close(done)",
            "ошибка компиляции",
            6
          ],
          [
            "G2",
            "close(done)",
            "разрешено",
            5
          ]
        ],
        "links": [
          "none"
        ],
        "code": "// Закрывает владелец",
        "note": "Получатель не может закрыть receive-only канал."
      }
    ]
  },
  {
    "id": "done-memory",
    "title": "Синхронизация и happens-before",
    "alt": "Синхронизация и happens-before: G1 пока не читает общую переменную. Закрытие синхронизировано с чтением после него. Запись предшествует чтению через happens-before.",
    "frames": [
      {
        "nodes": [
          [
            "G2",
            "result = 42",
            "запись",
            4
          ],
          [
            "G1",
            "<-done",
            "ожидает",
            6
          ]
        ],
        "links": [
          "none"
        ],
        "code": "result = 42",
        "note": "G1 пока не читает общую переменную."
      },
      {
        "nodes": [
          [
            "G2",
            "close(done)",
            "после записи",
            5
          ],
          [
            "G1",
            "<-done",
            "получает сигнал",
            5
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "close(done)",
        "note": "Закрытие синхронизировано с чтением после него."
      },
      {
        "nodes": [
          [
            "G2",
            "Завершила",
            "нет новых записей",
            7
          ],
          [
            "G1",
            "result == 42",
            "безопасное чтение",
            5
          ]
        ],
        "links": [
          "none"
        ],
        "code": "fmt.Println(result)",
        "note": "Запись предшествует чтению через happens-before."
      }
    ]
  },
  {
    "id": "done-production",
    "title": "Завершение, отмена и типичные ошибки",
    "alt": "Завершение, отмена и типичные ошибки: Отмена не означает, что worker уже завершён. Сигнал завершения приходит при выходе. Теперь можно завершать жизненный цикл.",
    "frames": [
      {
        "nodes": [
          [
            "Владелец",
            "cancel()",
            "просит остановиться",
            6
          ],
          [
            "Worker",
            "Ещё работает",
            "реагирует на ctx",
            4
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "cancel()",
        "note": "Отмена не означает, что worker уже завершён."
      },
      {
        "nodes": [
          [
            "Worker",
            "Выходит",
            "освобождает ресурсы",
            4
          ],
          [
            "workerDone",
            "Закрывается",
            "фактический выход",
            5
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "close(workerDone)",
        "note": "Сигнал завершения приходит при выходе."
      },
      {
        "nodes": [
          [
            "Владелец",
            "<-workerDone",
            "получил сигнал",
            5
          ],
          [
            "Worker",
            "Завершён",
            "ресурсы освобождены",
            7
          ]
        ],
        "links": [
          "none"
        ],
        "code": "<-workerDone",
        "note": "Теперь можно завершать жизненный цикл."
      }
    ]
  },
  {
    "id": "done-practice",
    "title": "Самостоятельная практика: RunWithDone",
    "alt": "Самостоятельная практика: RunWithDone: Первый шаг: создать настоящий канал. Обёртка владеет сигналом завершения. Проверь порядок событий управляемым тестом.",
    "frames": [
      {
        "nodes": [
          [
            "G1",
            "Создаёт done",
            "открытый канал",
            4
          ],
          [
            "G2",
            "Ещё нет",
            "callback не вызван",
            7
          ]
        ],
        "links": [
          "none"
        ],
        "code": "done := make(chan struct{})",
        "note": "Первый шаг: создать настоящий канал."
      },
      {
        "nodes": [
          [
            "G1",
            "Возвращает done",
            "не ждёт",
            5
          ],
          [
            "G2",
            "work()",
            "один вызов",
            4
          ]
        ],
        "links": [
          "none"
        ],
        "code": "go func() { ... }()",
        "note": "Обёртка владеет сигналом завершения."
      },
      {
        "nodes": [
          [
            "G2",
            "Возврат work",
            "закрывает done",
            5
          ],
          [
            "G1",
            "<-done",
            "может продолжить",
            5
          ]
        ],
        "links": [
          "arrow"
        ],
        "code": "// close после work",
        "note": "Проверь порядок событий управляемым тестом."
      }
    ]
  }
]);
const ascii=s=>Array.from(s,c=>c.charCodeAt(0));
const le=n=>[n&255,n>>>8&255];
const be=n=>[n>>>24,n>>>16&255,n>>>8&255,n&255];
const b64chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function fromBase64(s){s=s.replace(/\s/g,'');let a=[];for(let i=0;i<s.length;i+=4){let x=b64chars.indexOf(s[i]),y=b64chars.indexOf(s[i+1]),z=b64chars.indexOf(s[i+2]),w=b64chars.indexOf(s[i+3]);a.push((x<<2)|(y>>4));if(z>=0)a.push(((y&15)<<4)|(z>>2));if(w>=0)a.push(((z&3)<<6)|w)}return Uint8Array.from(a)}
function toBase64(a){let o='';for(let i=0;i<a.length;i+=3){let v=(a[i]<<16)|((a[i+1]||0)<<8)|(a[i+2]||0);o+=b64chars[v>>18]+b64chars[(v>>12)&63]+(i+1<a.length?b64chars[(v>>6)&63]:'=')+(i+2<a.length?b64chars[v&63]:'=')}return o}
function parseFont(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=o=>d.getUint16(o),i16=o=>d.getInt16(o),u32=o=>d.getUint32(o);
 const t={};for(let i=0;i<u16(4);i++){let o=12+16*i;t[String.fromCharCode(...bytes.slice(o,o+4))]=u32(o+8)}
 const unit=u16(t.head+18),long=i16(t.head+50)===1,loca=t.loca,glyf=t.glyf;
 const cmap=t.cmap;let cm;for(let i=0;i<u16(cmap+2);i++){let o=cmap+4+8*i,v=cmap+u32(o+4);if(u16(v)===4){cm=v;if(u16(o)===3&&u16(o+2)===1)break}}
 if(!cm)throw Error('A Unicode cmap format 4 font is required');
 const n=u16(cm+6)/2,e=cm+14,s=e+2*n+2,delta=s+2*n,ro=delta+2*n;
 function index(cp){for(let i=0;i<n;i++){if(cp>u16(e+2*i))continue;let st=u16(s+2*i);if(cp<st)return 0;let r=u16(ro+2*i),dd=i16(delta+2*i);if(!r)return(cp+dd)&65535;let g=u16(ro+2*i+r+2*(cp-st));return g?(g+dd)&65535:0}return 0}
 const cache=new Map(),numMetrics=u16(t.hhea+34);
 function advance(g){return u16(t.hmtx+4*Math.min(g,numMetrics-1))}
 const offset=g=>long?u32(loca+4*g):u16(loca+2*g)*2;
 function glyph(g,depth=0){
  if(cache.has(g))return cache.get(g);if(depth>8)throw Error('Composite glyph recursion');
  if(offset(g)===offset(g+1))return [];
  let o=glyf+offset(g),n=i16(o),out=[];o+=10;
  if(n>=0){let ends=[];for(let i=0;i<n;i++,o+=2)ends.push(u16(o));let count=n?ends[n-1]+1:0;o+=2+u16(o);let flags=[];while(flags.length<count){let f=bytes[o++];flags.push(f);if(f&8){let repeat=bytes[o++];while(repeat--)flags.push(f)}}let xs=[],ys=[],v=0;
   for(let f of flags){if(f&2)v+=(f&16?1:-1)*bytes[o++];else if(!(f&16)){v+=i16(o);o+=2}xs.push(v)}v=0;
   for(let f of flags){if(f&4)v+=(f&32?1:-1)*bytes[o++];else if(!(f&32)){v+=i16(o);o+=2}ys.push(v)}
   let k=0;for(let end of ends){let points=[];while(k<=end){points.push({x:xs[k],y:ys[k],on:!!(flags[k]&1)});k++}if(!points.length)continue;
    let first=points[0],last=points[points.length-1],mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2,on:true}),start=first.on?first:last.on?last:mid(last,first),poly=[start],current=start;
    let sequence=first.on?points.slice(1):last.on?points.slice(0,-1):points.slice();sequence.push(start);
    for(let i=0;i<sequence.length;i++){let p=sequence[i];if(p.on){poly.push(p);current=p;continue}let next=sequence[i+1]||start,q=next.on?next:mid(p,next);for(let z=1;z<=8;z++){let a=z/8,b=1-a;poly.push({x:b*b*current.x+2*b*a*p.x+a*a*q.x,y:b*b*current.y+2*b*a*p.y+a*a*q.y})}current=q;if(next.on)i++}out.push(poly);
   }
  }else{let flags;do{flags=u16(o);let component=u16(o+2);o+=4;let x,y;if(flags&1){x=i16(o);y=i16(o+2);o+=4}else{x=d.getInt8(o);y=d.getInt8(o+1);o+=2}if(!(flags&2)){x=0;y=0}let a=1,b=0,c=0,e=1;if(flags&8){a=e=i16(o)/16384;o+=2}else if(flags&64){a=i16(o)/16384;e=i16(o+2)/16384;o+=4}else if(flags&128){a=i16(o)/16384;b=i16(o+2)/16384;c=i16(o+4)/16384;e=i16(o+6)/16384;o+=8}for(let p of glyph(component,depth+1))out.push(p.map(q=>({x:a*q.x+c*q.y+x,y:b*q.x+e*q.y+y}))) }while(flags&32)}
  cache.set(g,out);return out;
 }
 return {unit,index,advance,glyph};
}
const blendCache=new Map();
function blend(bg,fg,k){if(k>=4)return fg;if(!k)return bg;const key=(bg*16+fg)*5+k;if(blendCache.has(key))return blendCache.get(key);let v=palette[bg].map((x,i)=>(x*(4-k)+palette[fg][i]*k)/4),best=0,min=Infinity;for(let i=0;i<palette.length;i++){let dist=v.reduce((s,x,j)=>s+(x-palette[i][j])**2,0);if(dist<min){min=dist;best=i}}blendCache.set(key,best);return best}
function raster(font,spec,i){
 const p=new Uint8Array(W*H),f=spec.frames[i];
 function pixel(x,y,c){if(x>=0&&x<W&&y>=0&&y<H)p[y*W+x]=c}
 function rect(x,y,w,h,c){for(let j=Math.max(0,y);j<Math.min(H,y+h);j++)p.fill(c,j*W+Math.max(0,x),j*W+Math.min(W,x+w))}
 function rounded(x,y,w,h,r,c){for(let j=0;j<h;j++){let dy=j<r?r-j-.5:j>=h-r?j-(h-r)+.5:0,dx=dy?Math.ceil(r-Math.sqrt(Math.max(0,r*r-dy*dy))):0;rect(x+dx,y+j,w-2*dx,1,c)}}
 function line(x1,y1,x2,y2,c){let dx=Math.abs(x2-x1),dy=-Math.abs(y2-y1),sx=x1<x2?1:-1,sy=y1<y2?1:-1,err=dx+dy;while(true){pixel(x1,y1,c);pixel(x1,y1+1,c);if(x1===x2&&y1===y2)break;let e=2*err;if(e>=dy){err+=dy;x1+=sx}if(e<=dx){err+=dx;y1+=sy}}}
 function width(s,size){return Array.from(s).reduce((a,c)=>a+font.advance(font.index(c.codePointAt(0))),0)*size/font.unit}
 function text(s,x,baseline,size,color,maxWidth=Infinity,center=false){
  const ideal=width(s,size);if(ideal>maxWidth)size=Math.max(11,Math.floor(size*maxWidth/ideal));let total=width(s,size);if(center)x+=(maxWidth-total)/2;
  for(let ch of s){let g=font.index(ch.codePointAt(0));if(g===0&&ch!==' ')throw Error('Missing glyph: '+ch);let scale=size/font.unit,polys=font.glyph(g).map(c=>c.map(q=>({x:x+q.x*scale,y:baseline-q.y*scale})));
   if(polys.length){let all=polys.flat(),xmin=Math.max(0,Math.floor(Math.min(...all.map(q=>q.x)))),xmax=Math.min(W-1,Math.ceil(Math.max(...all.map(q=>q.x)))),ymin=Math.max(0,Math.floor(Math.min(...all.map(q=>q.y)))),ymax=Math.min(H-1,Math.ceil(Math.max(...all.map(q=>q.y))));
    for(let yy=ymin;yy<=ymax;yy++){let coverage=new Uint8Array(xmax-xmin+1);for(let sub of [.25,.75]){let sy=yy+sub,cross=[];for(let poly of polys){for(let k=0;k<poly.length;k++){let a=poly[k],b=poly[(k+1)%poly.length];if((a.y>sy)!==(b.y>sy))cross.push(a.x+(sy-a.y)*(b.x-a.x)/(b.y-a.y))}}cross.sort((a,b)=>a-b);for(let k=0;k+1<cross.length;k+=2){let l=cross[k],r=cross[k+1];for(let xx=Math.max(xmin,Math.floor(l));xx<=Math.min(xmax,Math.floor(r));xx++){if(xx+.25>=l&&xx+.25<r)coverage[xx-xmin]++;if(xx+.75>=l&&xx+.75<r)coverage[xx-xmin]++}}}for(let xx=xmin;xx<=xmax;xx++){let q=coverage[xx-xmin];if(q)p[yy*W+xx]=blend(p[yy*W+xx],color,q)}}
   }x+=font.advance(g)*scale;
  }
 }
 function arrow(x1,x2,y,type){if(type==='none')return;line(x1,y,x2,y,4);line(x2-6,y-5,x2,y,4);line(x2-6,y+5,x2,y,4);if(type==='bi'){line(x1,y,x1+6,y-5,4);line(x1,y,x1+6,y+5,4)}}
 text(spec.title,18,29,21,3,500);text((i+1)+'/'+spec.frames.length,535,28,16,7,48,true);
 rect(18,43,564,1,2);
 for(let k=0;k<spec.frames.length;k++)rounded(18+k*32,51,26,4,2,k<=i?4:2);
 const n=f.nodes.length,gap=n===3?25:40,margin=18,cw=Math.floor((W-2*margin-(n-1)*gap)/n);
 for(let j=0;j<n;j++){let [a,b,c,status]=f.nodes[j],x=margin+j*(cw+gap),y=73;
  rounded(x,y,cw,116,11,2);rounded(x+1,y+1,cw-2,114,10,1);
  rounded(x+12,y+13,5,20,2,status);text(a,x+23,y+29,17,status,cw-35);
  rect(x+12,y+42,cw-24,1,8);
  text(b,x+10,y+71,19,3,cw-20,true);text(c,x+10,y+97,15,7,cw-20,true);
  if(j<n-1)arrow(x+cw+3,x+cw+gap-4,y+58,f.links[j]||'none');
 }
 rounded(18,202,564,42,8,1);rect(18,204,3,38,5);text(f.code,30,229,18,5,540);
 // Wrap the explanation at word boundaries; 2 lines at most.
 let words=f.note.split(' '),rows=[],row='';for(let word of words){let q=row?row+' '+word:word;if(width(q,16)>555&&row){rows.push(row);row=word}else row=q}if(row)rows.push(row);
 if(rows.length>2)throw Error('Caption too long: '+f.note);for(let k=0;k<rows.length;k++)text(rows[k],20,265+19*k,16,6,560);
 return p;
}
function gif(frames){
 let a=[...ascii('GIF89a'),...le(W),...le(H),0xF3,0,0,...palette.flat(),0x21,0xff,11,...ascii('NETSCAPE2.0'),3,1,0,0,0];
 for(let i=0;i<frames.length;i++){let p=frames[i];a.push(0x21,0xf9,4,4,...le(i===frames.length-1?300:240),0,0,0x2c,0,0,0,0,...le(W),...le(H),0,7);
  let bytes=[128],dict=new Map(),next=130,prefix=p[0];for(let k=1;k<p.length;k++){let v=p[k],key=prefix*16+v,found=dict.get(key);if(found!==undefined){prefix=found;continue}bytes.push(prefix);if(next<250)dict.set(key,next++);else{bytes.push(128);dict=new Map();next=130}prefix=v}bytes.push(prefix,129);for(let k=0;k<bytes.length;k+=255){let q=bytes.slice(k,k+255);a.push(q.length,...q)}a.push(0);
 }a.push(0x3b);return Uint8Array.from(a);
}
function crc(a){let c=0xffffffff;for(let v of a){c^=v;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^0xffffffff)>>>0}
function chunk(t,d){let q=[...ascii(t),...d];return [...be(d.length),...q,...be(crc(q))]}
function png(p){
 let raw=[];for(let y=0;y<H;y++){raw.push(0);for(let x=0;x<W;x+=2)raw.push((p[y*W+x]<<4)|p[y*W+x+1])}
 let z=[0x78,0x01],a=1,b=0;for(let v of raw){a=(a+v)%65521;b=(b+a)%65521}for(let i=0;i<raw.length;i+=32000){let q=raw.slice(i,i+32000),n=q.length;z.push(i+n===raw.length?1:0,...le(n),...le((~n)&65535),...q)}z.push(...be((b<<16)|a));
 return Uint8Array.from([137,80,78,71,13,10,26,10,...chunk('IHDR',[...be(W),...be(H),4,3,0,0,0]),...chunk('PLTE',palette.flat()),...chunk('IDAT',z),...chunk('IEND',[])]);
}
function build(fontBytes,spec){const font=parseFont(fontBytes),frames=spec.frames.map((_,i)=>raster(font,spec,i));return {gif:gif(frames),png:png(frames[frames.length-1]),width:W,height:H,frames:frames.length}}
module.exports={specs,build,fromBase64,toBase64};
if(typeof require==='function'&&require.main===module){
 const fs=require('node:fs'),path=require('node:path');
 if(!process.argv[2])throw Error('Pass the IBM Plex Mono Regular TTF path');
 const font=fs.readFileSync(process.argv[2]),dir=path.join(__dirname,'..','media');
 for(let s of specs){let r=build(font,s);fs.writeFileSync(path.join(dir,'concurrency-'+(s.id.startsWith('done-')?s.id:'start-'+s.id)+'.gif'),r.gif);fs.writeFileSync(path.join(dir,'concurrency-'+(s.id.startsWith('done-')?s.id:'start-'+s.id)+'-still.png'),r.png);console.log(s.id,r.frames,r.width,r.height)}
}
