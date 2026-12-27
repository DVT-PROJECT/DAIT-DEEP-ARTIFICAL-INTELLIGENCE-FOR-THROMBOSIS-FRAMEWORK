// @ts-nocheck
import { DashboardViewPart042 } from './DashboardViewPart042';
import { DashboardViewPart044 } from './DashboardViewPart044';
import { DashboardViewPart046 } from './DashboardViewPart046';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart047() {
    const model = useDashboardContext();
    return (<>
                <DashboardViewPart042 />

                <DashboardViewPart044 />
                <DashboardViewPart046 />
              </>);
}
