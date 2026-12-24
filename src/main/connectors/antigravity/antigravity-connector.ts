import { prepareWorkFolder, writeSiblingFile } from '../../platform/work-folder';
import { ConnectorError, type Connector, type Turn, type TurnResult } from '../connector';
import { runLocked } from '../locked-run';
import { agyArgs, agyInput, LOCKED_SETTINGS } from './args';
import { checkAgyHealth } from './health';
import { parseAgyLine } from './parse';
import { antigravityProfile } from './profile';
import { agyProgram } from './program';

export interface AntigravityOptions {
  workDir: string;
  /** Left to Antigravity's own default when missing. */
  model?: string;
}

export function createAntigravityConnector(options: AntigravityOptions): Connector {
  return {
    profile: antigravityProfile,
    hasTools: true,
    checkHealth: checkAgyHealth,
    run: (turn) => runAgy(options, turn),
  };
}

async function runAgy({ workDir, model }: AntigravityOptions, turn: Turn): Promise<TurnResult> {
  const program = agyProgram();
  if (!program) throw new ConnectorError('missing', 'Antigravity is not installed');

  const folder = await prepareWorkFolder(workDir);
  const settings = await writeSiblingFile(workDir, 'settings.json', JSON.stringify(LOCKED_SETTINGS));
  const schema = turn.schema && (await writeSiblingFile(workDir, 'schema.json', JSON.stringify(turn.schema)));
  try {
    return await runLocked({
      name: antigravityProfile.name,
      program,
      args: agyArgs({ settings: settings.path, schema: schema?.path }, model),
      cwd: folder.dir,
      stdin: agyInput(`${turn.system}\n\n${turn.prompt}`),
      turn,
      parseStdout: parseAgyLine,
    });
  } finally {
    await settings.remove();
    await schema?.remove();
    await folder.release();
  }
}
