# Comandos Básicos do Git (Guia Rápido)

Guia prático com os comandos essenciais do dia a dia para versionar e enviar seu projeto para o GitHub.

---

## ⚡ Resumo: "Quero subir"

Sempre que terminar uma alteração e quiser mandar tudo para o GitHub:

```powershell
git add .
git commit -m "descreva o que mudou"
git push origin main
```

Ou tudo em **uma linha só** (PowerShell):

```powershell
git add .; git commit -m "atualizacao"; git push origin main
```

---

## 🧪 Resumo: "Quero subir teste" (branch segura)

Para testes arriscados, sem mexer na `main`:

```powershell
git checkout -b teste/nome-do-teste
git add .
git commit -m "test: descreva o teste"
git push -u origin teste/nome-do-teste
```

Se der tudo certo e quiser trazer para a `main`:

```powershell
git checkout main
git merge teste/nome-do-teste
git push origin main
```

Se não gostar do teste, basta voltar para a `main`:

```powershell
git checkout main
```

---

## 1. Ver o estado do projeto

| Comando | O que faz |
| :--- | :--- |
| `git status` | Mostra quais arquivos foram modificados, criados ou estão prontos para commit. |
| `git log --oneline -n 10` | Lista os últimos 10 commits de forma resumida. |
| `git diff` | Mostra exatamente quais linhas foram alteradas (antes do `git add`). |
| `git branch -vv` | Mostra a branch atual e qual branch remota ela acompanha. |
| `git remote -v` | Mostra os endereços remotos configurados (ex.: seu repositório no GitHub). |

---

## 2. Salvar alterações (fluxo diário)

```powershell
# 1. Conferir o que mudou
git status

# 2. Adicionar um arquivo específico (ou "." para todos)
git add nome-do-arquivo.html
git add .

# 3. Criar o commit com uma mensagem clara
git commit -m "feat: descreva o que você fez"

# 4. Enviar para o GitHub
git push origin main
```

---

## 3. Atualizar seu projeto local com o GitHub

| Comando | O que faz |
| :--- | :--- |
| `git pull origin main` | Baixa e aplica as alterações mais recentes do GitHub no seu computador. |
| `git fetch` | Só verifica o que há de novo no GitHub, sem alterar seus arquivos ainda. |

---

## 4. Trabalhar com branches (ramificações)

```powershell
# Criar e já entrar em uma nova branch
git checkout -b nova-funcionalidade

# Voltar para a branch principal
git checkout main

# Juntar uma branch na main (estando na main)
git merge nova-funcionalidade
```

---

## 5. Desfazer erros comuns (com segurança)

| Comando | O que faz |
| :--- | :--- |
| `git restore nome-do-arquivo` | Descarta alterações não salvas (ainda sem `git add`) em um arquivo. |
| `git restore --staged nome-do-arquivo` | Tira o arquivo da área de stage (`git add`), sem apagar suas mudanças. |
| `git commit --amend -m "nova mensagem"` | Corrige a mensagem do último commit (só use antes do `git push`). |

---

## 6. Padrão curto para mensagens de commit

- `feat:` — nova funcionalidade (ex.: `feat: add lounge sofa texture`)
- `fix:` — correção de bug (ex.: `fix: correct camera zoom limit`)
- `docs:` — documentação (ex.: `docs: update README`)
- `style:` — ajustes visuais ou formatação
- `perf:` — melhorias de performance/otimização
- `refactor:` — reorganização de código sem mudar comportamento

---

## 7. Atalho completo para testar agora

Que tal praticar seu primeiro envio com este próprio arquivo?

```powershell
git status
git add comandos-git.md
git commit -m "docs: add basic git commands cheatsheet"
git push origin main
```
