# Подготовка компьютера (Windows): пошагово

Это делаешь ты сам, один раз. Займёт 20–30 минут. Все команды вставляй в **PowerShell**: «Пуск» → набрать `PowerShell` → открыть. Строка начинается с `PS C:\...>`.

## 1. Аккаунты
1. **GitHub**: зарегистрируйся на https://github.com (бесплатно). Там будет лежать код, и оттуда будет открываться сайт на телефоне.
2. **Claude**: для Claude Code нужна платная подписка (Pro или выше) или аккаунт Claude Console. Скорее всего, она у тебя уже есть.

## 2. Программы
Вставляй команды по одной и жди окончания каждой. Если Windows спросит разрешение, соглашайся.

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS.LTS -e
winget install --id GitHub.cli -e
```
- **Git** хранит историю изменений кода.
- **Node.js** запускает инструменты сборки сайта.
- **GitHub CLI (`gh`)** позволяет Claude Code самому создать репозиторий и опубликовать сайт.

Теперь **закрой PowerShell и открой заново**, чтобы Windows увидела новые программы.

Установка Claude Code:
```powershell
irm https://claude.ai/install.ps1 | iex
```
**Важно:** пока идёт скачивание, команда ничего не пишет на экран, это нормально. Подожди 2–5 минут, пока снова не появится строка `PS C:\...>`. Потом закрой и открой PowerShell и проверь `claude --version`.

Если установка не идёт, сначала проверь, доступен ли сервер загрузки:
```powershell
curl.exe -sI https://downloads.claude.ai/claude-code-releases/latest
```
- Первая строка `HTTP/... 200` — сервер доступен, просто запусти установку ещё раз.
- `403`, `App unavailable in region` или ничего (тишина, таймаут) — сервер не отвечает именно этому компьютеру. Частые причины: ограничения сети или провайдера, прокси/фаервол, либо Claude Code недоступен в стране, откуда идёт подключение (список стран: https://www.anthropic.com/supported-countries).
- Ошибка про `SSL/TLS secure channel`: выполни `[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12` и повтори установку.

Запасной способ установки (сервер тот же, поэтому при сетевой блокировке он тоже не поможет):
```powershell
winget install Anthropic.ClaudeCode
```

## 3. Проверка
```powershell
git --version
node -v
npm -v
gh --version
claude --version
```
Каждая команда должна напечатать номер версии.

## 4. Вход в аккаунты
```powershell
gh auth login
```
Выбирай: GitHub.com → HTTPS → Login with a web browser. Скопируй код, откроется браузер, вставь его.

Git нужно знать твоё имя (оно будет в истории изменений):
```powershell
git config --global user.name "Твоё имя"
git config --global user.email "почта@от.github"
```
Почта — та, на которую зарегистрирован GitHub. Репозиторий публичный, и эта почта будет видна в истории изменений. Если не хочешь её светить, возьми скрытую почту GitHub: github.com → Settings → Emails, адрес вида `12345678+логин@users.noreply.github.com`. На той же странице можно включить «Keep my email addresses private».

## 5. Папка проекта
1. Создай папку, например `C:\Projects\kcal-tracker`.
2. Скопируй туда **все файлы из этого архива** (CLAUDE.md, папку docs и т.д.).
3. Открой эту папку в PowerShell и запусти Claude Code:
```powershell
cd C:\Projects\kcal-tracker
claude
```
4. При первом запуске Claude Code попросит войти: откроется браузер, войди в свой аккаунт Claude.
5. Открой файл `START_PROMPT.md` (например, в Блокноте), скопируй **весь текст после линии** и вставь в Claude Code. Нажми Enter.

## Полезно знать про Claude Code
- `Shift+Tab` переключает режимы. Режим **plan** означает «сначала план, потом код».
- `Esc` останавливает Claude, если он пошёл не туда.
- `/clear` начинает новый разговор, файлы проекта при этом остаются. Удобно перед каждой новой фазой: Claude заново прочитает CLAUDE.md и PLAN.md.
- `claude -c` продолжает последний разговор в этой папке.
- Если не хочется работать в терминале, Claude Code есть и в десктопном приложении Claude, и в VS Code. Файлы проекта те же.

## Если что-то пошло не так
- **«npm.ps1 cannot be loaded because running scripts is disabled»**: выполни один раз
  ```powershell
  Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
  ```
  и ответь `Y`.
- **«claude не является командой» / not recognized**: закрой и открой PowerShell. Не помогло — инструкция: https://code.claude.com/docs/en/troubleshoot-install
- **`winget` не найден**: установи «App Installer» из Microsoft Store.
- Любая другая ошибка: скопируй её текст целиком в Claude Code, он объяснит.

## Как поставить приложение на iPhone (после фазы 1)
1. Claude Code даст ссылку вида `https://<твой-логин>.github.io/kcal-tracker/`.
2. Открой её в **Safari** на iPhone.
3. «Поделиться» → «На экран Домой» → «Добавить».
4. Дальше открывай **только с иконки**: у приложения с экрана «Домой» свои данные, отдельные от Safari.
