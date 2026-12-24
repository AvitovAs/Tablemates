import { AgentsContext } from './agents-context';
import { Shell } from './Shell';
import { useHarness } from './use-harness';
import styles from './App.module.css';

export function App() {
  const { data, error } = useHarness();

  if (!data) {
    return (
      <p className={styles.loading} role="status">
        {error || 'Opening the room…'}
      </p>
    );
  }

  return (
    <AgentsContext.Provider value={data.agents}>
      <Shell data={data} />
    </AgentsContext.Provider>
  );
}
