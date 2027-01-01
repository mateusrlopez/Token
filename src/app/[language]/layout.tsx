import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLanguage, languageCodes, languages } from '@/i18n/model/languages';

export const dynamicParams = false;

export function generateStaticParams() {
    return languageCodes.map((language) => ({ language }));
}

export async function generateMetadata({ params }: LayoutProps<'/[language]'>): Promise<Metadata> {
    const { language } = await params;
    return isLanguage(language) ? { title: languages[language].texts.pageTitle } : {};
}

export default async function LanguageLayout({ children, params }: LayoutProps<'/[language]'>) {
    const { language } = await params;
    if (!isLanguage(language)) notFound();
    return (
        <html lang={languages[language].htmlLang}>
            <body>{children}</body>
        </html>
    );
}
