declare global {
  interface Window {
    PokiSDK?: {
      commercialBreak?: () => Promise<void>;
      rewardedBreak?: () => Promise<boolean>;
      gameplayStart?: () => void;
      gameplayStop?: () => void;
    };
    CrazyGames?: {
      SDK?: {
        ad?: {
          requestAd?: (type: 'midgame' | 'rewarded', callbacks: { adFinished?: () => void; adError?: () => void }) => void;
        };
      };
    };
  }
}

export const AdManager = {
  notifyGameplayStart() {
    try {
      window.PokiSDK?.gameplayStart?.();
    } catch {
      // Safe no-op outside portal wrapper
    }
  },

  notifyGameplayStop() {
    try {
      window.PokiSDK?.gameplayStop?.();
    } catch {
      // Safe no-op outside portal wrapper
    }
  },

  async showMidrollAd(onComplete: () => void) {
    try {
      if (window.PokiSDK?.commercialBreak) {
        await window.PokiSDK.commercialBreak();
        onComplete();
        return;
      }
      if (window.CrazyGames?.SDK?.ad?.requestAd) {
        window.CrazyGames.SDK.ad.requestAd('midgame', {
          adFinished: onComplete,
          adError: onComplete,
        });
        return;
      }
    } catch {
      // Fallback straight through
    }
    onComplete();
  },

  async showRewardedAd(onReward: () => void, onDismiss?: () => void) {
    try {
      if (window.PokiSDK?.rewardedBreak) {
        const earned = await window.PokiSDK.rewardedBreak();
        if (earned) onReward();
        else onDismiss?.();
        return;
      }
      if (window.CrazyGames?.SDK?.ad?.requestAd) {
        window.CrazyGames.SDK.ad.requestAd('rewarded', {
          adFinished: onReward,
          adError: onDismiss,
        });
        return;
      }
    } catch {
      // Fallback below
    }
    onReward();
  },
};
