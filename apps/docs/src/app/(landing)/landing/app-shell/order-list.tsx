"use client";

import { useRef } from "react";
import type { ReactElement } from "react";

import { Avatar } from "@elmeragroup/fuse/avatar";
import { Badge } from "@elmeragroup/fuse/badge";
import { Button } from "@elmeragroup/fuse/button";
import { Checkbox } from "@elmeragroup/fuse/checkbox";
import { Empty } from "@elmeragroup/fuse/empty";
import { ScrollArea } from "@elmeragroup/fuse/scroll-area";
import { Skeleton } from "@elmeragroup/fuse/skeleton";

import { cn, tv } from "../../../../lib/tv";
import { useDashboard } from "./dashboard-context";
import { ORDER_STATUSES, relativeDate, SELLERS } from "./dashboard-orders";
import type { Order } from "./dashboard-orders";
import { audienceOf, groupByStatus, visibleOrders } from "./dashboard-state";
import type { Audience, StatusGroup } from "./dashboard-state";
import { OrderStatusIcon } from "./order-status-icon";
import { useBulkBarRoom } from "./use-bulk-bar-room";

// The current row fills with accent, and muted text on it measures 4.43:1 in the neutral themes,
// so a muted cell takes the accent foreground on that row through the row's `group/order`.
const MUTED_CELL = cn("text-muted-foreground group-aria-[current=true]/order:text-accent-foreground");

const orderList = tv({
  slots: {
    // The pane is a size container, so columns follow the window's width, not the viewport's.
    pane: "@container relative min-h-0 flex-1",
    // The sticky group headers stack above the rows, so the scrollbar stacks above them; else
    // each header covers the thumb and it draws in pieces.
    scroll: "h-full *:data-[slot=scroll-area-scrollbar]:z-30",
    list: "group/list m-0 list-none p-0 pb-24",
    // Sticky, so the band stays opaque: the page background below a faint muted tint, which
    // keeps the header quieter than the rows in both schemes.
    groupHead:
      "text-sm sticky top-0 z-20 flex h-9 items-center gap-2 border-b border-border bg-background px-4 text-foreground before:absolute before:inset-0 before:-z-10 before:bg-muted/50",
    groupLabel: "text-sm font-medium m-0",
    groupCount: "text-muted-foreground tabular-nums",
    rows: "m-0 list-none p-0",
    item: "group/row relative border-b border-border/60",
    // A 40px column the checkbox sits in, shown on hover, focus or once anything is checked.
    check:
      "absolute inset-y-0 left-0 z-10 flex w-10 items-center justify-center opacity-0 transition-opacity duration-150 group-hover/row:opacity-100 group-data-[checking=true]/list:opacity-100 focus-within:opacity-100 motion-reduce:transition-none",
    // The scroll margin keeps the checkbox's focus ring clear of a group's header and of the
    // scroller's edges after a scroll to the checkbox. The ring extends 2px beyond the checkbox. In
    // forced colors the outline, 2px wide at a 2px offset, extends 4px. The margin is in px, as
    // they are, so it matches them at any root font size.
    checkbox: "scroll-my-[2px] forced-colors:scroll-my-[4px]",
    // The list clips its rows, so a row draws its focus inside its box. Forced colors drop the
    // current row's fill, so there it takes a Highlight bar 4px in, between the focus outline and
    // the checkbox. Presses pass through the bar.
    row: "group/order text-sm flex h-10 w-full cursor-default items-center gap-3 pr-4 pl-10 text-left text-foreground transition-colors duration-100 outline-none hover:bg-muted/70 focus-visible:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-hidden focus-visible:-outline-offset-2 focus-visible:ring-inset aria-[current=true]:bg-accent aria-[current=true]:text-accent-foreground motion-reduce:transition-none forced-colors:aria-[current=true]:before:pointer-events-none forced-colors:aria-[current=true]:before:absolute forced-colors:aria-[current=true]:before:inset-y-1.5 forced-colors:aria-[current=true]:before:left-1 forced-colors:aria-[current=true]:before:w-0.75 forced-colors:aria-[current=true]:before:bg-[Highlight]",
    id: `text-xs w-13 shrink-0 font-mono tabular-nums ${MUTED_CELL}`,
    // The customer keeps its name; the product gives way first. The campaign is in the detail.
    customer: "font-medium w-32 shrink-0 truncate",
    // The product takes the free width itself; the spacer stands in only where it is hidden, so
    // no empty flex item spends a gap the product could use.
    product: `@lg:block hidden min-w-0 flex-1 truncate ${MUTED_CELL}`,
    spacer: "@lg:hidden flex-1",
    meter: `text-xs @4xl:block hidden shrink-0 font-mono tabular-nums ${MUTED_CELL}`,
    // `outline` draws in the text colour; the border token keeps the badge quieter than the name.
    channel: `@md:inline-flex hidden shrink-0 border-border ${MUTED_CELL}`,
    // The seller's column keeps its width in personal views, where it stays empty, so every
    // view lines up column for column.
    seller: "@md:flex hidden size-6 shrink-0",
    // A ring keeps the avatar's edge on hovered and selected rows, which share its fill.
    avatar: "size-6 ring-1 ring-border",
    date: `text-xs w-8 shrink-0 text-right tabular-nums ${MUTED_CELL}`,
    skeletonRow: "flex h-10 items-center gap-3 border-b border-border/60 pr-4 pl-10",
    skeletonIcon: "size-3.5 rounded-full",
    skeletonId: "h-3 w-12",
    skeletonName: "h-3.5 w-36",
    skeletonProduct: "@lg:block hidden h-3 w-28",
    skeletonDate: "ml-auto h-3 w-8",
    empty: "h-full",
  },
  variants: {
    // A group's header sticks over the rows that scroll under it, which the scroller counts as in
    // view. Top scroll padding of the header's height stops a scroll to a focused row or checkbox
    // below the header.
    grouped: { true: { scroll: "[&_[data-slot=scroll-area-viewport]]:scroll-pt-9" } },
  },
});

const styles = orderList();

/** One order row: a checkbox beside a button that selects the order. */
function OrderRow({ order, audience }: { order: Order; audience: Audience }): ReactElement {
  const { state, dispatch, openOrder, revealing, revealed } = useDashboard();
  const current = state.selected === order.id;
  const seller = SELLERS[order.seller];

  return (
    <li className={styles.item()}>
      <span className={styles.check()}>
        <Checkbox
          aria-label={`Select ${order.customer}`}
          className={styles.checkbox()}
          checked={state.checked.includes(order.id)}
          onCheckedChange={() => {
            dispatch({ _tag: "Toggle", id: order.id });
          }}
        />
      </span>
      <button
        type="button"
        ref={revealing?.id === order.id ? revealed : undefined}
        data-row
        data-order-id={order.id}
        data-customer={order.customer}
        aria-current={current ? "true" : "false"}
        className={styles.row()}
        onClick={() => {
          openOrder(order.id);
        }}>
        <OrderStatusIcon status={order.status} />
        <span className={styles.id()}>{order.id}</span>
        <span className={styles.customer()}>{order.customer}</span>
        <span className={styles.product()}>{order.product}</span>
        <span className={styles.spacer()} />
        <span className={styles.meter()}>{order.meterPointId}</span>
        <Badge variant="outline" size="sm" className={styles.channel()}>
          {order.channel}
        </Badge>
        <span className={styles.seller()}>
          {audience === "shared" ? (
            <Avatar.Root className={styles.avatar()}>
              <Avatar.Fallback>{seller.initials}</Avatar.Fallback>
            </Avatar.Root>
          ) : null}
        </span>
        <time dateTime={order.created} className={styles.date()}>
          {relativeDate(order.created)}
        </time>
        {/* The icon shows the status. The row takes its name from its cells, so this span puts
            the status in the name. */}
        <span className="sr-only">{`, ${ORDER_STATUSES[order.status].label}`}</span>
      </button>
    </li>
  );
}

function GroupSection({ group, audience }: { group: StatusGroup; audience: Audience }): ReactElement {
  const label = ORDER_STATUSES[group.status].label;
  return (
    <li>
      <div className={styles.groupHead()}>
        <OrderStatusIcon status={group.status} />
        <h3 className={styles.groupLabel()}>{label}</h3>
        <span className={styles.groupCount()}>{group.orders.length}</span>
      </div>
      <ul aria-label={label} className={styles.rows()}>
        {group.orders.map((order) => (
          <OrderRow key={order.id} order={order} audience={audience} />
        ))}
      </ul>
    </li>
  );
}

const SKELETON_ROWS = 9;

/** Placeholder rows in the list's own geometry, shown while a view "fetches". */
function LoadingRows(): ReactElement {
  return (
    <div role="status" aria-label="Loading orders">
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <div key={index} className={styles.skeletonRow()}>
          <Skeleton className={styles.skeletonIcon()} />
          <Skeleton className={styles.skeletonId()} />
          <Skeleton className={styles.skeletonName()} />
          <Skeleton className={styles.skeletonProduct()} />
          <Skeleton className={styles.skeletonDate()} />
        </div>
      ))}
    </div>
  );
}

function EmptyList(): ReactElement {
  const { state, navigate } = useDashboard();
  return (
    <Empty.Root className={styles.empty()}>
      <Empty.Header>
        <Empty.Title>No orders here</Empty.Title>
        <Empty.Description>
          {state.scope === "all"
            ? "This queue is empty."
            : "Nothing matches this tab. Show every order instead."}
        </Empty.Description>
      </Empty.Header>
      {state.scope === "all" ? null : (
        <Empty.Content>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              navigate({ _tag: "Scope", scope: "all" });
            }}>
            Show all orders
          </Button>
        </Empty.Content>
      )}
    </Empty.Root>
  );
}

/**
 * The order list, grouped by status like Linear's issue groups: a sticky header with the status
 * and its count, then one row per order. Each group is a list named after its status.
 */
export function OrderList(): ReactElement {
  const { state, loading } = useDashboard();

  const orders = visibleOrders(state);
  const audience = audienceOf(state.view);
  const checking = state.checked.length > 0;
  const list = useRef<HTMLUListElement>(null);
  useBulkBarRoom(list, checking);
  const content = loading ? (
    <LoadingRows />
  ) : orders.length === 0 ? (
    <EmptyList />
  ) : (
    <ul ref={list} aria-label="Orders" data-checking={checking} className={styles.list()}>
      {state.grouping === "status" ? (
        groupByStatus(orders).map((group) => (
          <GroupSection key={group.status} group={group} audience={audience} />
        ))
      ) : (
        <li>
          <ul aria-label="All orders" className={styles.rows()}>
            {orders.map((order) => (
              <OrderRow key={order.id} order={order} audience={audience} />
            ))}
          </ul>
        </li>
      )}
    </ul>
  );

  return (
    <div className={styles.pane()}>
      <ScrollArea.Root className={styles.scroll({ grouped: state.grouping === "status" })}>
        {content}
      </ScrollArea.Root>
    </div>
  );
}
