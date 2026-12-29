import styles from './Icon.module.css';

const PATHS = {
    sun: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
    moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
    statistics: 'M5 20v-7M12 20V4M19 20v-10',
    help: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.8v.1',
    attention: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7.5v5.5M12 16.4v.1',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    flag: 'M5 21V4h13l-3 4.5 3 4.5H5',
    close: 'M6 6l12 12M18 6L6 18',
    backspace: 'M8 5h12v14H8l-6-7zM11 9.5l5 5M16 9.5l-5 5',
};

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
    return (
        <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
            <path d={PATHS[name]} />
        </svg>
    );
}
