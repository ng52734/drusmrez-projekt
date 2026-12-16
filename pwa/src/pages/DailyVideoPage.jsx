import SectionHeading from '../components/SectionHeading.jsx';
import DailyVideoCard from '../components/DailyVideoCard.jsx';

export default function DailyVideoPage({ onWatch }) {
    return (
        <>
            <SectionHeading
                title="Daily Video"
                subtitle="One thoughtful video, chosen by your group."
            />

            <DailyVideoCard onWatch={onWatch} />

            <div className="fc-info-panel">
                <b>
                    Watch together, at your own pace
                </b>

                <p>
                    Your group can see everyone's progress once they finish the daily pick.
                </p>
            </div>
        </>
    );
}