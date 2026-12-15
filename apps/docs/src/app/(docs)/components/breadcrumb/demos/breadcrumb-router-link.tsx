"use client";

import type { ComponentProps } from "react";

import { Breadcrumb } from "@elmeragroup/fuse/breadcrumb";

function RouterLink({ href = "#", children, ...props }: ComponentProps<"a">) {
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}

export function BreadcrumbRouterLink() {
  return (
    <Breadcrumb.Root label="Orders">
      <Breadcrumb.List>
        <Breadcrumb.Item>
          <Breadcrumb.Link render={<RouterLink href="/" />}>Home</Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator />
        <Breadcrumb.Item>
          <Breadcrumb.Link render={<RouterLink href="#orders" />}>Orders</Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator />
        <Breadcrumb.Item>
          <Breadcrumb.Page>Order 1042</Breadcrumb.Page>
        </Breadcrumb.Item>
      </Breadcrumb.List>
    </Breadcrumb.Root>
  );
}
