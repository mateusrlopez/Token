import Link from 'next/link';
import { languageCodes, languages } from '@/i18n/model/languages';
import styles from './page.module.css';

export default function HomePage() {
    return (
        <main>
            <ul className={styles.languages}>
                {languageCodes.map((code) => (
                    <li key={code}>
                        {/* The other page is not requested before the player asks for it. */}
                        <Link
                            href={`/${code}`}
                            lang={languages[code].htmlLang}
                            hrefLang={languages[code].htmlLang}
                            prefetch={false}>
                            {languages[code].linkName}
                        </Link>
                    </li>
                ))}
            </ul>
        </main>
    );
}
