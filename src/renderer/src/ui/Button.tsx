import type { ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: 'primary' | 'dark' | 'soft' | 'waiting' | 'danger';
  small?: boolean;
};

export function Button({ tone = 'soft', small = false, className = '', ...rest }: Props) {
  const classes = [styles.button, styles[tone], small && styles.small, className].filter(Boolean).join(' ');
  return <button type="button" className={classes} {...rest} />;
}
