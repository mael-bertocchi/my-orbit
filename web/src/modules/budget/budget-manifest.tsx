import { ChartPie, History, Settings, Wallet } from 'lucide-react';
import type { PortalApp } from 'modules/apps/apps-models';

/**
 * @constant budget
 * @description The spending: statistics on the operations, and the operations themselves. Its code only
 * loads once it is opened, or once its tile shows on the home page.
 */
export const budget: PortalApp = {
    id: 'budget',
    name: 'budget.appName',
    summary: 'budget.appSummary',
    icon: Wallet,
    tabs: [
        { to: '/budget', label: 'navigation.statistics', icon: ChartPie, end: true },
        { to: '/budget/history', label: 'navigation.history', icon: History },
        { to: '/budget/settings', label: 'navigation.settings', icon: Settings }
    ],
    load: () => import('pages/budget/budget'),
    loadWidget: () => import('pages/budget/budget-widget/budget-widget')
};
