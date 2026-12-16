import SectionHeading from '../components/SectionHeading.jsx';

export default function ProfilePage() {
    return (
        <div className="fc-narrow">
            <SectionHeading
                title="My Profile"
                subtitle="Your Focus Club space."
            />

            <section className="fc-panel fc-profile-card">
                <span className="fc-profile-avatar">
                    A
                </span>

                <h2>
                    Alex Morgan
                </h2>

                <p>
                    Member since recently
                </p>

                <div className="fc-profile-stats">
                    <span>
                        <b>12</b>
                        Videos watched
                    </span>

                    <span>
                        <b>4.5h</b>
                        Focused time
                    </span>

                    <span>
                        <b>3</b>
                        Groups
                    </span>
                </div>

                <p className="fc-footnote">
                    Profile details are sample content until account data is connected.
                </p>
            </section>
        </div>
    );
}