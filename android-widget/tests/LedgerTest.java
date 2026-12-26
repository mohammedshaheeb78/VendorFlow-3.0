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
        check(data.agedInvoices(today).size(), 0);
        data.vendor("a","A","500.50");
        data.vendor("b","B","0");
        data.vendor("c","C","-200");
        data.invoice("a","day36","3200",false,"2026-11-20");
        data.invoice("a","day35","25",false,"2026-11-21");
        data.invoice("a","day34","0.1",false,"2026-11-22");
        data.invoice("a","paid","101",true,"2026-10-15");
        data.invoice("a","oldest","100",false,"2025-12-01");
        data.invoice("a","no date","0.2",false,"");
        data.invoice("b","settled","1200",false,"2026-09-26");
        data.payment("b","1200");
        data.invoice("c","credit","100",false,"2026-08-26");
        data.invoice("unknown","orphan","9",false,"2026-09-25");
        check(data.total(),"₹3,826.80");
        List<Ledger.Invoice> rows = data.agedInvoices(today);
        check(rows.size(),2);
        check(rows.get(0).number, "oldest");
        check(rows.get(1).number, "day36");
        check(Ledger.ageLabel(rows.get(1).issued,today),"36 days old · 20 Nov 2026");
        check(data.agedInvoices(today.plusDays(1)).size(),3);
        check(data.agedInvoices(today.plusDays(1)).get(2).number,"day35");
        data.invoice("a","return","-1200",false,"2026-11-10");
        check(data.total(),"₹2,626.80");
        check(data.agedInvoices(today).get(1).amount, "₹-1,200.00");
        data.payment("a","-1200");
        check(data.total(),"₹3,826.80");
        data.payment("a","5000");
        check(data.total(),"₹-1,173.20");
        check(data.agedInvoices(today).size(),0);
        check(Ledger.money(new BigDecimal("10000000.895")), "₹1,00,00,000.90");

        Ledger dates = new Ledger();
        dates.vendor("x","X","0");
        dates.invoice("x","future","1",false,"2028-10-01");
        dates.invoice("x","unknown","1",false,null);
        dates.invoice("x","invalid","1",false,"2026-02-30");
        dates.invoice("x","leap","1",false,"2024-02-29T00:00:00");
        check(dates.agedInvoices(LocalDate.parse("2024-04-04")).size(),0);
        check(dates.agedInvoices(LocalDate.parse("2024-04-05")).size(),1);
        check(dates.total(),"₹4.00");
        System.out.println("Balance and invoice aging tests passed");
    }
}
