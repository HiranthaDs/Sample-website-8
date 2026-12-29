# Food Hut table service

Food Hut Orders is the cashier entry. My tables is the waiter entry. Kitchen opens independently with a timeline and grouped preparation counts. The shared FH number follows the visit across table changes, kitchen rounds and the receipt. Account creation is under Workspace Accounts with separate Kitchen, Cashier and Waiter roles.

The current waiter drafts survive switching tables in the same page. Pending submissions retain their retry reference in the browser tab. A fresh page load can discard an unsent basket. Kitchen staff complete individual dish lines, allowing a waiter to collect ready food while the remaining dishes cook.

Open **Food Hut → Operations → Dine In**. An owner or Food Hut business administrator can create waiters. Use the waiter's email, name and mobile number. The first password is the phone number exactly as entered. The waiter signs in through Food Hut and sets a personal password before taking orders.

1. The waiter starts on open order cards. Choose **New order**, enter the table number and choose dishes. Search by name, description, SKU or price, and narrow results by category. A customer phone number is optional.
2. Tap a table card to add items, change tables, close the visit or delete the open order. Deletion voids the visit and cancels its tickets while preserving its history.
3. Open **Kitchen** in a separate window. The board shows tickets to cook, tickets ready for pickup and the last 24 hours of collections. A ticket still waiting after 12 minutes turns red. Choose **Mark cooked**, then the waiter chooses **Mark collected** at pickup.
4. **Close and print receipt** saves the bill and opens the system print dialog. Select the POS printer and matching paper size. Walk-in bills appear in Food Hut Customers, and bills with a recognized phone number link to a customer profile. Use the saved invoice to reprint the same bill.
5. In the Food Hut admin overview, open **Operations → Monthly reports**. Choose a business month, select a waiter to see their orders, and expand an order for dishes, prices, notes and invoice details. Rounds use the taking waiter and submission time. Closed bills use the assigned waiter and closing time. The report uses Asia/Colombo.

## During service

| Situation                                  | Staff action and system behaviour                                                                                                                                                        |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A phone loses its connection after sending | Keep the same browser tab and select **Retry saved request**. The tab retains the pending request and PostgreSQL recognises its reference. An unsubmitted basket is held in page memory. |
| Another waiter opens the same table        | The database accepts one open visit. Check the occupied table before choosing a different number.                                                                                        |
| A table changes during an edit             | A revision check rejects the stale change. Refresh and review the latest round before sending.                                                                                           |
| A dish sells out or its price changes      | The server checks availability and calculates prices when accepting each round. Earlier rounds keep their accepted prices.                                                               |
| The kitchen or waiter taps twice           | Each status transition can be repeated safely. The kitchen records the cook and time. Collection records the collecting staff member and time.                                           |
| Printing is cancelled or paper runs out    | Open the saved invoice from reports and reprint the same number. Closing or reprinting the receipt does not charge a payment.                                                            |
| A bill spans midnight                      | The order round belongs to its submission day. The closed bill belongs to the closing day, even when those dates differ.                                                                 |
| The hosted service says tables cannot load | Check migration history on the linked project. The service requires the dining foundation, dining service and kitchen migrations.                                                        |

## Release verification

Apply migrations in filename order with an authorized project database connection. Use an authorized waiter and cashier to verify one complete shift workflow. Verify the physical printer, the hosted three-image slideshow, and the waiter’s first sign-in on the released HTTPS origin.
