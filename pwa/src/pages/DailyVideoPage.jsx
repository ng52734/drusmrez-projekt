
import { useState } from 'react';
import { useAuth } from '../auth/AuthProvider.jsx';
import SectionHeading from '../components/SectionHeading.jsx';
import DailyVideoCard from '../components/DailyVideoCard.jsx';

const initialComments = [
    {
        id: 1,
        name: "Maya",
        avatar: "M",
        time: "2 hours ago",
        text: "I really liked the reminder to slow down and focus on one thing at a time."
    },
    {
        id: 2,
        name: "Leo",
        avatar: "L",
        time: "1 hour ago",
        text: "This made me think about how often I rush through things without enjoying them."
    },
    {
        id: 3,
        name: "Sam",
        avatar: "S",
        time: "30 minutes ago",
        text: "A really interesting perspective. Definitely worth discussing!"
    }
];

export default function DailyVideoPage({ video, onWatch }) {
    const { user } = useAuth();

    const [comments, setComments] = useState(initialComments);
    const [newComment, setNewComment] = useState('');

    const displayName =
        user?.user_metadata?.full_name ||
        user?.user_metadata?.name ||
        user?.email?.split('@')[0] ||
        'You';

    const avatar =
        displayName.charAt(0).toUpperCase();

    function handlePostComment(event) {
        event.preventDefault();

        const text = newComment.trim();

        if (!text) return;

        const comment = {
            id: Date.now(),
            name: displayName,
            avatar,
            time: 'Just now',
            text
        };

        setComments(current => [comment, ...current]);
        setNewComment('');
    }

    return (
        <>
            <SectionHeading
                title="Daily Video"
                subtitle="One thoughtful video, chosen by your group."
            />

            <DailyVideoCard video={video} onWatch={onWatch} />

            <div className="fc-info-panel">
                <b>Watch together, at your own pace</b>
                <p>
                    Your group can see everyone's progress once they finish
                    the daily pick.
                </p>
            </div>

            <section className="fc-video-discussion">
                <div className="fc-discussion-heading">
                    <div>
                        <h2>Group discussion</h2>
                        <p>Share your thoughts about today's video.</p>
                    </div>

                    <span>{comments.length} comments</span>
                </div>

                <form
                    className="fc-comment-form"
                    onSubmit={handlePostComment}
                >
                    <div className="fc-comment-avatar">
                        {user?.user_metadata?.avatar_url ? (
                            <img
                                src={user.user_metadata.avatar_url}
                                alt=""
                            />
                        ) : avatar}
                    </div>

                    <div className="fc-comment-input-area">
                        <textarea
                            value={newComment}
                            onChange={event => setNewComment(event.target.value)}
                            placeholder="Share your thoughts..."
                            rows="3"
                        />

                        <button
                            type="submit"
                            className="fc-button"
                            disabled={!newComment.trim()}
                        >
                            Post comment
                        </button>
                    </div>
                </form>

                <div className="fc-comment-list">
                    {comments.map(comment => (
                        <article className="fc-comment" key={comment.id}>
                            <span className="fc-comment-avatar">
                                {comment.avatar}
                            </span>

                            <div className="fc-comment-content">
                                <div className="fc-comment-meta">
                                    <b>{comment.name}</b>
                                    <small>{comment.time}</small>
                                </div>

                                <p>{comment.text}</p>
                            </div>
                        </article>
                    ))}
                </div>
            </section>
        </>
    );
}
