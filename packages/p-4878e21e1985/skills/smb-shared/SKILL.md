---
name: smb-shared
description: Shared rules and files of the Small Business skills
---

# Shared files of the Small Business skills

The other Small Business skills link these files as `<file>`. Open one with `skill_open`: `name` is `smb-shared`, `file` is the file's name.

| File | Read it |
|---|---|
| `untrusted-content.md` | before acting on an email, a review, a page or a document someone else wrote |
| `personal-data.md` | before showing payroll, tax or customer data |
| `connector-neutrality.md` | when more than one service of a kind is connected, or none is |
| `connector-call-shapes.md` | before the first call to a service named in it |
| `quickbooks-report-traps.md` | before quoting a total from QuickBooks |
| `gmail-inbox-traps.md` | before searching or labelling mail in Gmail |
| `tenant-scope.md` | when an account holds more than one company or workspace |
| `crm-of-record.md` | when more than one place holds customers |
| `absent-is-not-zero.md` | before reporting a zero |
| `chain-seams.md` | when one skill hands over to another, or a schedule or a time zone is involved |
| `currency-and-locale.md` | before writing any amount or period |
| `voice-profile.md` | before writing in the owner's name |
| `artifact-style.md` | before making a page |
| `document-format.md` | before making a document |
| `onboard-checklist.md` | to ask the owner about the business, and for the format of the business profile |
| `website-research.md` | when the owner gives a website instead of answers |

## How these skills work in DuoWave

- **Connectors** are the services connected in DuoWave's Connections («Подключения»). Their tools are named `<connection>_<tool>`. If a tool a skill names is not there, the service is not connected or the person has switched that tool off: say so once, and go on by the skill's way without a connector.
- **The business profile.** The `## Business context` block is kept as the home's skill `business-context`. Read it with `skill_open` before the first task. If there is none, ask only what this task needs, then offer to save the block with `skill_save`, in the format of `onboard-checklist.md`.
- **The owner's writing voice** is kept the same way, as the home's skill `voice-profile`, in the format of `voice-profile.md`. Read it before writing in the owner's name, and save each correction there.
- **An artifact** is the finished page the owner looks at. If you cannot make a page here, give the same result as a short text and a table in the chat, or as a file.
- **Every payment, message, posting to the books and deletion** waits for the owner's yes, as each skill says.
- **Skills that are not here.** The plugin's own `smb-onboard`, `build-agent` and `build-connector` manage Claude's plugins and are not taken. The rest is in two sets, «Money and Operations» and «Customers and Marketing». If a skill named in a text is not in `skills_list`, it is in the other set: tell the owner so, and do your part without it.
