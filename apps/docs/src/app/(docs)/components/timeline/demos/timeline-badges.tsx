"use client";

import { DescriptionList } from "@elmeragroup/fuse/description-list";
import { Timeline } from "@elmeragroup/fuse/timeline";

/** The price rows each product change lists. */
function PriceRows() {
  return (
    <>
      <DescriptionList.Item>
        <DescriptionList.Term>Monthly fee</DescriptionList.Term>
        <DescriptionList.Details>
          <span className="font-medium tabular-nums">NOK 9 per month</span>
        </DescriptionList.Details>
      </DescriptionList.Item>
      <DescriptionList.Item>
        <DescriptionList.Term>Renewable energy</DescriptionList.Term>
        <DescriptionList.Details>
          <span className="font-medium tabular-nums">3.01 øre per kWh</span>
        </DescriptionList.Details>
      </DescriptionList.Item>
      <DescriptionList.Item>
        <DescriptionList.Term>Energy and climate reporting</DescriptionList.Term>
        <DescriptionList.Details>
          <span className="font-medium tabular-nums">NOK 99 per month</span>
        </DescriptionList.Details>
      </DescriptionList.Item>
    </>
  );
}

export function TimelineBadges() {
  return (
    <Timeline.Root className="max-w-md">
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Badges>
            <Timeline.Badge variant="info">Start product</Timeline.Badge>
            <Timeline.Badge variant="soft-info">Spot</Timeline.Badge>
          </Timeline.Badges>
          <Timeline.Title>Fixed price</Timeline.Title>
          <Timeline.Time date="2026-12-09">Effective 9 December 2026</Timeline.Time>
          <Timeline.Description className="mbs-2">
            <DescriptionList.Root>
              <DescriptionList.Content layout="inline">
                <PriceRows />
              </DescriptionList.Content>
            </DescriptionList.Root>
          </Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Badges>
            <Timeline.Badge variant="info">Product change</Timeline.Badge>
            <Timeline.Badge variant="soft-info">Bulk</Timeline.Badge>
          </Timeline.Badges>
          <Timeline.Title>Fixed price</Timeline.Title>
          <Timeline.Time date="2027-07-01">Effective 1 July 2027</Timeline.Time>
          <Timeline.Description className="mbs-2">
            <DescriptionList.Root>
              <DescriptionList.Content layout="inline">
                <PriceRows />
              </DescriptionList.Content>
            </DescriptionList.Root>
          </Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
      <Timeline.Item>
        <Timeline.Indicator />
        <Timeline.Content>
          <Timeline.Badges>
            <Timeline.Badge variant="info">Product change</Timeline.Badge>
            <Timeline.Badge variant="soft-info">Main fund</Timeline.Badge>
          </Timeline.Badges>
          <Timeline.Title>Fixed price</Timeline.Title>
          <Timeline.Time date="2028-01-01">Effective 1 January 2028</Timeline.Time>
          <Timeline.Description className="mbs-2">
            <DescriptionList.Root>
              <DescriptionList.Content layout="inline">
                <PriceRows />
              </DescriptionList.Content>
            </DescriptionList.Root>
          </Timeline.Description>
        </Timeline.Content>
      </Timeline.Item>
    </Timeline.Root>
  );
}
