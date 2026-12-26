package app.vendorflow.widget;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public class LedgerTest {
    static void check(Object value, Object expected) {
        if (!expected.equals(value)) throw new AssertionError(value + " != " + expected);
    }
    public static void main(String[] args) {
        LocalDate today = LocalDate.parse("2026-12-26");
        Ledger data = new Ledger();
        check(data.total(), "₹0.00");
        check(data.reminders(today).size(), 0);
        data.vendor("a","A","500.50");
        data.vendor("b","B","0");
        data.vendor("c","C","-200");
        data.invoice("a","7","3200",false,"2027-01-02");
        data.invoice("a","8","25",false,"2027-01-03");
        data.invoice("a","today","0.1",false,"2026-12-26");
        data.invoice("a","paid","101",true,"2026-12-25");
        data.invoice("a","overdue","100",false,"2026-12-01");
        data.invoice("a","no date","0.2",false,"");
        data.invoice("b","settled","1200",false,"2026-12-26");
        data.payment("b","1200");
        data.invoice("c","credit","100",false,"2026-12-26");
        data.invoice("unknown","orphan","9",false,"2026-12-25");
        check(data.total(),"₹3,826.80");
        List<Ledger.Reminder> rows = data.reminders(today);
        check(rows.size(),3);
        check(rows.get(0).number, "overdue");
        check(rows.get(1).number, "today");
        check(rows.get(2).number, "7");
        check(data.reminders(today.plusDays(1)).size(),4);
        check(Ledger.dueLabel(rows.get(0).due,today),"Overdue · 1 Dec");
        check(Ledger.dueLabel(rows.get(1).due,today),"Due today");
        check(Ledger.dueLabel(rows.get(2).due,today),"Due 2 Jan 2027");
        data.invoice("a","return","-1200",false,"2026-12-25");
        check(data.total(),"₹2,626.80");
        check(data.reminders(today).get(1).amount, "₹-1,200.00");
        data.payment("a","-1200");
        check(data.total(),"₹3,826.80");
        data.payment("a","5000");
        check(data.total(),"₹-1,173.20");
        check(data.reminders(today).size(),0);
        check(Ledger.money(new BigDecimal("10000000.895")), "₹1,00,00,000.90");
        System.out.println("Balance and reminder tests passed");
    }
}
