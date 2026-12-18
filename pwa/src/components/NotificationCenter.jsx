
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';

function formatNotificationDate(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '';

    return date.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

function getDestination(type) {
    if (
        type === 'daily_video_submitted' ||
        type === 'new_comment'
    ) {
        return 'video';
    }

    return 'groups';
}

export default function NotificationCenter({ userId, onNavigate }) {
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [open, setOpen] = useState(false);
    const [error, setError] = useState('');
    const [actionLoading, setActionLoading] = useState(false);

    const unreadCount = notifications.filter(
        notification => !notification.read_at
    ).length;

    useEffect(() => {
        if (!userId) {
            setNotifications([]);
            setLoading(false);
            return;
        }

        let cancelled = false;

        async function loadNotifications() {
            setLoading(true);
            setError('');

            const { data, error: loadError } = await supabase
                .from('notifications')
                .select(
                    'id, actor_id, type, title, message, group_id, created_at, read_at'
                )
                .eq('recipient_id', userId)
                .order('created_at', { ascending: false })
                .limit(50);

            if (cancelled) return;

            if (loadError) {
                setError(loadError.message);
            } else {
                setNotifications(data || []);
            }

            setLoading(false);
        }

        loadNotifications();

        const channel = supabase
            .channel(`notifications-${userId}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'notifications',
                    filter: `recipient_id=eq.${userId}`,
                },
                payload => {
                    setNotifications(current => {
                        if (
                            current.some(
                                item => item.id === payload.new.id
                            )
                        ) {
                            return current;
                        }

                        return [payload.new, ...current].slice(0, 50);
                    });
                }
            )
            .subscribe();

        return () => {
            cancelled = true;
            supabase.removeChannel(channel);
        };
    }, [userId]);

    async function markAsRead(notificationId) {
        const { error: updateError } = await supabase
            .from('notifications')
            .update({ read_at: new Date().toISOString() })
            .eq('id', notificationId)
            .is('read_at', null);

        if (updateError) {
            setError(updateError.message);
            return false;
        }

        setNotifications(current =>
            current.map(notification =>
                notification.id === notificationId
                    ? {
                        ...notification,
                        read_at: notification.read_at ||
                            new Date().toISOString(),
                    }
                    : notification
            )
        );

        return true;
    }

    async function handleNotificationClick(notification) {
        const { error: deleteError } = await supabase
            .from('notifications')
            .delete()
            .eq('id', notification.id)
            .eq('recipient_id', userId);

        if (deleteError) {
            setError(deleteError.message);
            return;
        }

        setNotifications(current =>
            current.filter(item => item.id !== notification.id)
        );

        setOpen(false);
        onNavigate(getDestination(notification.type));
    }

    async function handleMarkAllRead() {
        setActionLoading(true);
        setError('');

        const { error: updateError } = await supabase
            .from('notifications')
            .update({ read_at: new Date().toISOString() })
            .eq('recipient_id', userId)
            .is('read_at', null);

        if (updateError) {
            setError(updateError.message);
        } else {
            const now = new Date().toISOString();

            setNotifications(current =>
                current.map(notification => ({
                    ...notification,
                    read_at: notification.read_at || now,
                }))
            );
        }

        setActionLoading(false);
    }

    async function handleDelete(notificationId) {
        setActionLoading(true);
        setError('');

        const { error: deleteError } = await supabase
            .from('notifications')
            .delete()
            .eq('id', notificationId)
            .eq('recipient_id', userId);

        if (deleteError) {
            setError(deleteError.message);
        } else {
            setNotifications(current =>
                current.filter(item => item.id !== notificationId)
            );
        }

        setActionLoading(false);
    }

    return (
        <div className="fc-notification-center">
            <button
                type="button"
                className="fc-notification-bell"
                onClick={() => setOpen(current => !current)}
                aria-label={
                    unreadCount > 0
                        ? `Notifications, ${unreadCount} unread`
                        : 'Notifications'
                }
                aria-expanded={open}
            >
                <span aria-hidden="true">🔔</span>

                {unreadCount > 0 && (
                    <span className="fc-notification-count">
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                )}
            </button>

            {open && (
                <section
                    className="fc-notification-panel"
                    aria-label="Notifications"
                >
                    <div className="fc-notification-header">
                        <div>
                            <h2>Notifications</h2>
                            <p>
                                {unreadCount === 0
                                    ? 'You are all caught up.'
                                    : `${unreadCount} unread`}
                            </p>
                        </div>

                        <button
                            type="button"
                            className="fc-notification-close"
                            onClick={() => setOpen(false)}
                            aria-label="Close notifications"
                        >
                            ×
                        </button>
                    </div>

                    {unreadCount > 0 && (
                        <button
                            type="button"
                            className="fc-notification-mark-all"
                            onClick={handleMarkAllRead}
                            disabled={actionLoading}
                        >
                            Mark all as read
                        </button>
                    )}

                    {error && (
                        <p className="fc-notification-error">
                            {error}
                        </p>
                    )}

                    <div className="fc-notification-list">
                        {loading ? (
                            <p className="fc-notification-empty">
                                Loading notifications...
                            </p>
                        ) : notifications.length === 0 ? (
                            <p className="fc-notification-empty">
                                No notifications yet.
                            </p>
                        ) : (
                            notifications.map(notification => (
                                <article
                                    key={notification.id}
                                    className={
                                        `fc-notification-item ${
                                            notification.read_at
                                                ? ''
                                                : 'is-unread'
                                        }`
                                    }
                                >
                                    <button
                                        type="button"
                                        className="fc-notification-content"
                                        onClick={() =>
                                            handleNotificationClick(notification)
                                        }
                                    >
                                        <span className="fc-notification-title">
                                            {notification.title}
                                        </span>

                                        <span className="fc-notification-message">
                                            {notification.message}
                                        </span>

                                        <span className="fc-notification-date">
                                            {formatNotificationDate(
                                                notification.created_at
                                            )}
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        className="fc-notification-delete"
                                        onClick={() =>
                                            handleDelete(notification.id)
                                        }
                                        disabled={actionLoading}
                                        aria-label="Delete notification"
                                        title="Delete notification"
                                    >
                                        ×
                                    </button>
                                </article>
                            ))
                        )}
                    </div>
                </section>
            )}
        </div>
    );
}
