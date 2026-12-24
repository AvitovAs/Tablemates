import { Button } from '../../ui/Button';
import { Panel } from '../../ui/Panel';
import { useRun } from '../../ui/Toasts';

export function ProjectFolder({ path }: { path: string | null }) {
  const run = useRun();
  return (
    <Panel>
      <h2>Project folder</h2>
      <p style={{ overflowWrap: 'anywhere' }}>{path ? <bdi>{path}</bdi> : 'No folder chosen yet.'}</p>
      <div>
        <Button tone="primary" onClick={() => run(() => window.harness.chooseProject())}>
          Choose folder
        </Button>
      </div>
    </Panel>
  );
}
