import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const URL_HISTORY_KEY = 'urlHistory';
const MAX_URL_HISTORY = 20;

let outputChannel: vscode.OutputChannel;

function saveUrl(context: vscode.ExtensionContext, url: string) {
    const history = context.globalState.get<string[]>(URL_HISTORY_KEY, []);
    const updated = [url, ...history.filter((u) => u !== url)].slice(0, MAX_URL_HISTORY);
    context.globalState.update(URL_HISTORY_KEY, updated);
}

async function pickUrl(context: vscode.ExtensionContext): Promise<string | undefined> {
    const history = context.globalState.get<string[]>(URL_HISTORY_KEY, []);
    const NEW_ITEM = '$(add)  Digitar nova URL...';

    const items: vscode.QuickPickItem[] = [
        ...(history.length > 0
            ? [{ label: 'Recentes', kind: vscode.QuickPickItemKind.Separator }]
            : []),
        ...history.map((url, i) => ({
            label: url,
            description: i === 0 ? 'última usada' : undefined,
        })),
        { label: '', kind: vscode.QuickPickItemKind.Separator },
        { label: NEW_ITEM },
    ];

    const picked = await vscode.window.showQuickPick(items, {
        title: 'Clonar Repositório — Passo 1/2',
        placeHolder: history.length > 0 ? 'Escolha uma URL recente ou digite uma nova' : 'Digite a URL do repositório',
        ignoreFocusOut: true,
    });

    if (!picked) { return undefined; }

    if (picked.label === NEW_ITEM) {
        return vscode.window.showInputBox({
            title: 'Clonar Repositório — URL',
            prompt: 'URL do repositório (SSH ou HTTPS)',
            placeHolder: 'git@gitlab.com:org/repo.git',
            ignoreFocusOut: true,
        });
    }

    return picked.label;
}

function nextAvailableName(base: string, parentDir: string): string {
    let name = base;
    let counter = 2;
    while (fs.existsSync(path.join(parentDir, name))) {
        name = `${base}-${counter}`;
        counter++;
    }
    return name;
}

export function activate(context: vscode.ExtensionContext) {
    outputChannel = vscode.window.createOutputChannel('Git Clone Branch');

    const command = vscode.commands.registerCommand('gitCloneBranch.clone', async () => {
        const repoUrl = await pickUrl(context);
        if (!repoUrl) { return; }

        const branch = await vscode.window.showInputBox({
            title: 'Clonar Repositório — Passo 2/3',
            prompt: 'Nome da branch',
            placeHolder: '110-effective-boundary-2',
            ignoreFocusOut: true,
        });
        if (!branch) { return; }

        const folderName = await vscode.window.showInputBox({
            title: 'Clonar Repositório — Passo 3/3',
            prompt: 'Nome da pasta de destino',
            value: branch,
            ignoreFocusOut: true,
        });
        if (!folderName) { return; }

        const lastDir = context.globalState.get<string>('lastCloneDir');
        const defaultUri = vscode.Uri.file(lastDir ?? os.homedir());

        const folderResult = await vscode.window.showOpenDialog({
            title: 'Escolha onde clonar',
            canSelectFiles: false,
            canSelectFolders: true,
            canSelectMany: false,
            defaultUri,
            openLabel: 'Clonar aqui',
        });
        if (!folderResult || folderResult.length === 0) { return; }

        const targetDir = folderResult[0].fsPath;
        await context.globalState.update('lastCloneDir', targetDir);

        const existingDir = path.join(targetDir, folderName);

        // Pasta já existe — perguntar o que fazer
        if (fs.existsSync(existingDir)) {
            const choice = await vscode.window.showWarningMessage(
                `A pasta "${folderName}" já existe em ${targetDir}.`,
                { modal: true },
                'Abrir existente',
                'Clonar em nova pasta'
            );

            if (!choice) { return; }

            if (choice === 'Abrir existente') {
                vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(existingDir), { forceNewWindow: false });
                return;
            }

            // 'Clonar em nova pasta': encontra o próximo nome disponível (ex: pasta-2, pasta-3...)
            const newName = nextAvailableName(folderName, targetDir);
            await runClone(context, repoUrl, branch, newName, targetDir);
            return;
        }

        await runClone(context, repoUrl, branch, folderName, targetDir);
    });

    context.subscriptions.push(command);
}

async function runClone(
    context: vscode.ExtensionContext,
    repoUrl: string,
    branch: string,
    folderName: string,
    targetDir: string
) {
    const cloneDir = path.join(targetDir, folderName);

    outputChannel.clear();
    outputChannel.show(true);
    outputChannel.appendLine(`$ git clone ${repoUrl} -b ${branch} ${folderName}`);
    outputChannel.appendLine(`Destino: ${targetDir}\n`);

    let exitCode = 0;

    await vscode.window.withProgress(
        {
            location: vscode.ProgressLocation.Notification,
            title: `Clonando "${folderName}"...`,
            cancellable: false,
        },
        () =>
            new Promise<void>((resolve) => {
                const proc = cp.spawn(
                    'git',
                    ['clone', repoUrl, '-b', branch, folderName],
                    {
                        cwd: targetDir,
                        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
                    }
                );

                proc.stdout.on('data', (d: Buffer) => outputChannel.append(d.toString()));
                proc.stderr.on('data', (d: Buffer) => outputChannel.append(d.toString()));

                proc.on('close', (code) => {
                    exitCode = code ?? 1;
                    resolve();
                });

                proc.on('error', (err) => {
                    outputChannel.appendLine(`\nErro ao iniciar o git: ${err.message}`);
                    exitCode = 1;
                    resolve();
                });
            })
    );

    if (exitCode !== 0) {
        outputChannel.appendLine('\n✗ Clone falhou (veja o erro acima).');
        vscode.window.showErrorMessage(
            'Clone falhou. Veja detalhes no painel "Git Clone Branch".',
            'Abrir painel'
        ).then((c) => { if (c === 'Abrir painel') { outputChannel.show(); } });
        return;
    }

    saveUrl(context, repoUrl);
    outputChannel.appendLine('\n✓ Clone concluído com sucesso!');

    vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(cloneDir), { forceNewWindow: false });
}

export function deactivate() {}
