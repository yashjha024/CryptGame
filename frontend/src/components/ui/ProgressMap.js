import React from 'react';

export function ProgressMap({ levelsCount = 15, currentLevel, highestLevel, scores = {}, onSelectLevel }) {
  return (
    <div className="border-t border-cryptic-border pt-6 mt-6">
      <h4 className="font-mono text-cryptic-muted text-xs uppercase tracking-widest mb-4">> CAMPAIGN_PROGRESS</h4>
      <div className="grid grid-cols-5 md:grid-cols-15 gap-2">
        {Array.from({ length: levelsCount }, (_, i) => {
          const levelNum = i + 1;
          const isUnlocked = levelNum <= highestLevel;
          const isCurrent = levelNum === currentLevel;
          const score = scores[levelNum];

          let blockStyle = "border-cryptic-border bg-cryptic-dark text-cryptic-muted";
          if (isCurrent) blockStyle = "border-cryptic-accent bg-cryptic-accent/10 text-cryptic-accent";
          else if (isUnlocked) blockStyle = "border-cryptic-muted bg-cryptic-surface text-cryptic-text hover:border-white cursor-pointer";

          return (
            <div
              key={levelNum}
              onClick={() => isUnlocked && onSelectLevel && onSelectLevel(levelNum)}
              className={`border rounded-sm p-2 text-center font-mono text-xs uppercase transition-colors ${blockStyle}`}
            >
              <div>L{levelNum}</div>
              {score && <div className="text-[10px] mt-1 text-cryptic-muted opacity-70">S:{score}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
