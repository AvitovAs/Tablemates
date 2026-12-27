import { usePagePicture } from '../room/use-page-picture';
import styles from './WorkScreen.module.css';

/** A picture of the page that a request made. The place stays empty until there is one. */
export function Thumbnail({ page, large }: { page: { taskId: string; file: string }; large?: boolean }) {
  const picture = usePagePicture(page);
  return <span className={large ? styles.picture : styles.thumbnail}>{picture && <img src={picture} alt="" />}</span>;
}
