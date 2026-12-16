export default function SectionHeading({
    title,
    subtitle,
    action,
    onAction
}) {
    return (
        <div className="fc-section-heading">
            <div>
                <h2>
                    {title}
                </h2>

                {subtitle && (
                    <p>
                        {subtitle}
                    </p>
                )}
            </div>

            {action && (
                <button
                    className="fc-text-button"
                    onClick={onAction}
                >
                    {action} →
                </button>
            )}
        </div>
    );
}