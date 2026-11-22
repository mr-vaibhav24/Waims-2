'use client';

import { useState, useEffect } from 'react';
import { UserPlus, UserCheck, Loader2 } from 'lucide-react';

interface FollowButtonProps {
  targetId: string;
  targetType?: 'author' | 'institution';
  initialFollowing?: boolean;
  initialCount?: number;
  className?: string;
}

export function FollowButton({
  targetId,
  targetType = 'author',
  initialFollowing = false,
  initialCount = 0,
  className = '',
}: FollowButtonProps) {
  const [isFollowing, setIsFollowing] = useState<boolean>(initialFollowing);
  const [followerCount, setFollowerCount] = useState<number>(initialCount);
  const [loading, setLoading] = useState<boolean>(false);
  const [isHovered, setIsHovered] = useState<boolean>(false);

  // Fetch live follow status on mount
  useEffect(() => {
    let unmounted = false;
    const fetchStatus = async () => {
      try {
        const endpoint =
          targetType === 'author'
            ? `/api/authors/${encodeURIComponent(targetId)}/follow`
            : `/api/institutions/${encodeURIComponent(targetId)}/follow`;

        const res = await fetch(endpoint);
        if (res.ok && !unmounted) {
          const data = await res.json();
          if (typeof data.isFollowing === 'boolean') {
            setIsFollowing(data.isFollowing);
          }
          if (typeof data.followerCount === 'number') {
            setFollowerCount(data.followerCount);
          }
        }
      } catch {
        // Keep initial states
      }
    };

    fetchStatus();
    return () => {
      unmounted = true;
    };
  }, [targetId, targetType]);

  const handleToggle = async () => {
    if (loading) return;

    // Optimistic toggle
    const prevFollowing = isFollowing;
    const prevCount = followerCount;
    const nextFollowing = !prevFollowing;
    const nextCount = nextFollowing ? prevCount + 1 : Math.max(0, prevCount - 1);

    setIsFollowing(nextFollowing);
    setFollowerCount(nextCount);
    setLoading(true);

    try {
      const endpoint =
        targetType === 'author'
          ? `/api/authors/${encodeURIComponent(targetId)}/follow`
          : `/api/institutions/${encodeURIComponent(targetId)}/follow`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle' }),
      });

      if (res.ok) {
        const data = await res.json();
        if (typeof data.isFollowing === 'boolean') {
          setIsFollowing(data.isFollowing);
        }
        if (typeof data.followerCount === 'number') {
          setFollowerCount(data.followerCount);
        }
      } else if (res.status === 401) {
        // Redirect to login or show notice
        window.location.href = `/auth/login?redirect=${encodeURIComponent(window.location.pathname)}`;
      } else {
        // Revert on error
        setIsFollowing(prevFollowing);
        setFollowerCount(prevCount);
      }
    } catch {
      // Revert on network failure
      setIsFollowing(prevFollowing);
      setFollowerCount(prevCount);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <button
        onClick={handleToggle}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        disabled={loading}
        aria-pressed={isFollowing}
        aria-label={isFollowing ? 'Unfollow author' : 'Follow author'}
        className={`inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-all shadow-sm ${
          isFollowing
            ? isHovered
              ? 'bg-rose-50 text-rose-700 border border-rose-200'
              : 'bg-stone-100 text-ink border border-stone-200 hover:bg-stone-200'
            : 'bg-brand text-white hover:bg-brand-dark'
        }`}
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : isFollowing ? (
          isHovered ? (
            <span>Unfollow</span>
          ) : (
            <>
              <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Following</span>
            </>
          )
        ) : (
          <>
            <UserPlus className="w-3.5 h-3.5" />
            <span>Follow</span>
          </>
        )}
      </button>

      <span className="text-xs text-ink-3 font-medium">
        {followerCount} {followerCount === 1 ? 'follower' : 'followers'}
      </span>
    </div>
  );
}
