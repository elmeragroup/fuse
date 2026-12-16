"use client";

import { Breadcrumb } from "@elmeragroup/fuse/breadcrumb";

export function BreadcrumbCustomSeparator() {
  return (
    <Breadcrumb.Root label="Invoices">
      <Breadcrumb.List>
        <Breadcrumb.Item>
          <Breadcrumb.Link href="#account">Account</Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator>/</Breadcrumb.Separator>
        <Breadcrumb.Item>
          <Breadcrumb.Link href="#invoices">Invoices</Breadcrumb.Link>
        </Breadcrumb.Item>
        <Breadcrumb.Separator>/</Breadcrumb.Separator>
        <Breadcrumb.Item>
          <Breadcrumb.Page>Invoice 2041</Breadcrumb.Page>
        </Breadcrumb.Item>
      </Breadcrumb.List>
    </Breadcrumb.Root>
  );
}
