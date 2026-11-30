import React from 'react';

interface SectionProps {
    id?: string;
    children?: React.ReactNode;
    footer?: React.ReactNode;
}

export default function Section({ id, children, footer }: SectionProps) {
    return (
        <section
            id={id}
            className="flex min-h-screen pt-16 sm:pt-20 md:snap-start md:snap-always scroll-mt-0 flex-col justify-between"
        >
            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-6 sm:py-10 sm:px-6 lg:px-8">
                {children}
            </div>
            {footer}
        </section>
    )
}