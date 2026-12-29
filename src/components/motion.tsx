'use client';

import React from 'react';
import { Tab, Tabs } from '@heroui/react';
import { iconSize } from './styles';

export interface MorphTabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ComponentType<{ size?: number; className?: string }>;
}

export function MorphFilterTabs<T extends string = string>({
  tabs,
  activeTab,
  onTabChange,
  className = '',
}: {
  tabs: MorphTabItem<T>[];
  activeTab: T;
  onTabChange: (id: T) => void;
  layoutId?: string;
  className?: string;
}) {
  return (
    <Tabs
      selectedKey={activeTab}
      onSelectionChange={(key) => onTabChange(String(key) as T)}
      radius="md"
      disableAnimation
      classNames={{
        base: `max-w-full ${className}`,
        tabList: 'bg-subtle p-0.5 rounded-lg gap-0.5 max-w-full flex-wrap',
        cursor: 'bg-accent-soft! rounded-lg shadow-none',
        tab: 'w-auto data-[focus-visible=true]:outline-offset-[-2px] h-auto min-h-11 min-w-11 md:min-h-9 md:min-w-9 px-2.5 py-1 rounded-lg',
        tabContent: 'text-xs font-medium text-muted group-data-[selected=true]:text-accent group-data-[selected=true]:font-semibold',
        panel: 'hidden',
      }}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <Tab
            key={tab.id}
            title={
              <span className="flex items-center gap-1.5">
                {Icon && <Icon size={iconSize} />}
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded-lg tabular-nums font-medium ${
                      activeTab === tab.id ? 'bg-surface text-accent' : 'bg-surface text-muted'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </span>
            }
          />
        );
      })}
    </Tabs>
  );
}
