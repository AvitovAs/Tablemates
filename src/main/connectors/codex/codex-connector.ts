import { prepareWorkFolder, writeSiblingFile } from '../../platform/work-folder';
import { ConnectorError, type Connector, type Turn, type TurnResult } from '../connector';
import { runLocked } from '../locked-run';
import { codexArgs } from './args';
import { checkCodexHealth } from './health';
import { parseCodexLine, parseCodexStderr } from './parse';
import { codexProfile } from './profile';
import { codexProgram } from './program';

export function createCodexConnector({ workDir }: { workDir: string }): Connector {
  return {
    profile: codexProfile,
    hasTools: true,
    checkHealth: checkCodexHealth,
    run: (turn) => runCodex(workDir, turn),
  };
}

async function runCodex(workDir: string, turn: Turn): Promise<TurnResult> {
  const program = codexProgram();
  if (!program) throw new ConnectorError('missing', 'Codex is not installed');

  const folder = await prepareWorkFolder(workDir);
  const schema = turn.schema && (await writeSiblingFile(workDir, 'schema.json', JSON.stringify(turn.schema)));
  try {
    return await runLocked({
      name: codexProfile.name,
      program,
      args: codexArgs({ schemaFile: schema?.path, model: turn.model }),
      cwd: folder.dir,
      stdin: `${turn.system}\n\n${turn.prompt}`,
      turn,
      parseStdout: parseCodexLine,
      parseStderr: parseCodexStderr,
    });
  } finally {
    await schema?.remove();
    await folder.release();
  }
}
