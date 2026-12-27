import { useEffect, useState } from 'react';

/** What the finished page looks like, once the app has taken a picture of it. An Undo can change the page, so it asks again. */
export function usePagePicture(page: { taskId: string; file: string } | undefined, undone = 0): string {
  const [taken, setTaken] = useState({ key: '', picture: '' });
  const key = page ? `${undone}/${page.taskId}/${page.file}` : '';

  useEffect(() => {
    if (!page) return;
    let current = true;
    window.harness.pagePicture(page.taskId, page.file).then(
      (picture) => current && setTaken({ key, picture }),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [key]);

  return taken.key === key ? taken.picture : '';
}
