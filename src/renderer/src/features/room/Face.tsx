import type { Who } from '../../app/agents-context';
import { ColorDot } from '../../ui/ColorDot';
import { Character } from './Character';

/** The small face next to a name. Whoever has no face gets a dot in their colour. */
export function Face({ who }: { who: Who }) {
  return who.profile ? <Character profile={who.profile} mood="idle" headOnly /> : <ColorDot color={who.color} />;
}
