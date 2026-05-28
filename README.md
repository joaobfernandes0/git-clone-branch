# Git Clone Branch

Extensão para VS Code que clona um repositório git direto pelo Explorer, criando a pasta de destino com o mesmo nome da branch.

Equivalente a rodar:
```bash
git clone <url> -b <branch> <branch>
```

## Instalação

### A partir do repositório

```bash
git clone git@github.com:joaobfernandes0/git-clone-branch.git
cd git-clone-branch
npm install
npm run compile
npx @vscode/vsce package --no-dependencies --allow-missing-repository
code --install-extension git-clone-branch-*.vsix
```

### Atualizar após mudanças no repositório

```bash
git pull
npm run compile
npx @vscode/vsce package --no-dependencies --allow-missing-repository
code --install-extension git-clone-branch-*.vsix
```

Após instalar, recarregue o VS Code: `Ctrl+Shift+P` → `Developer: Reload Window`.

## Como usar

A extensão aparece na aba **Explorer** do VS Code na seção **"Clonar Repositório"**, disponível mesmo sem nenhuma pasta aberta.

Também acessível pelo Command Palette (`Ctrl+Shift+P`) com o comando `Clonar Repositório (branch → pasta)`.

### Passo a passo

**1. URL do repositório**

Abre um menu com o histórico de URLs já usadas. Selecione uma da lista ou escolha "Digitar nova URL..." para inserir uma nova.

**2. Nome da branch**

Digite o nome da branch que deseja clonar. A pasta de destino terá exatamente esse nome.

**3. Pasta de destino**

Abre um seletor de pasta. A última pasta usada é lembrada automaticamente entre sessões.

**4. Resultado**

- Se a pasta ainda não existir: clona e abre o projeto na janela atual.
- Se a pasta já existir: exibe um aviso com duas opções:
  - **Abrir existente** — abre a pasta que já existe.
  - **Clonar em nova pasta** — clona em `<branch>-2`, `<branch>-3`, etc.

O progresso do clone aparece em tempo real no painel **"Git Clone Branch"** na parte inferior do VS Code.

## Requisitos

- Git instalado e acessível no PATH
- Credenciais SSH ou HTTPS configuradas para o repositório
