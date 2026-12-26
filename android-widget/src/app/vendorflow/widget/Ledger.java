package app.vendorflow.widget;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Keep Main's signed balances independent from invoice age and paid flags. */
final class Ledger {
    static final int AGE_LIMIT = 35;
    private static final DateTimeFormatter FULL = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);
    private final Map<String, BigDecimal> balances = new HashMap<>();
    private final Map<String, String> names = new HashMap<>();
    private final List<Invoice> invoices = new ArrayList<>();

    void vendor(String id, String name, String opening) {
        names.put(id, name);
        balances.put(id, new BigDecimal(opening));
    }

    void invoice(String id, String number, String amount, boolean paid, String invoiceDate) {
        BigDecimal value = new BigDecimal(amount);
        if (!balances.containsKey(id)) return;
        balances.put(id, balances.get(id).add(value));
        if (paid || invoiceDate == null || invoiceDate.length() < 10) return;
        try {
            LocalDate issued = LocalDate.parse(invoiceDate.substring(0, 10));
            invoices.add(new Invoice(id, names.get(id), number, money(value), issued));
        } catch (DateTimeParseException invalidDate) {
            // An undated invoice still affects the balance, but its age is unknown.
        }
    }

    void payment(String id, String amount) {
        if (balances.containsKey(id))
            balances.put(id, balances.get(id).subtract(new BigDecimal(amount)));
    }

    String total() {
        BigDecimal sum = BigDecimal.ZERO;
        for (BigDecimal balance : balances.values()) sum = sum.add(balance);
        return money(sum);
    }

    List<Invoice> agedInvoices(LocalDate today) {
        LocalDate cutoff = today.minusDays(AGE_LIMIT);
        List<Invoice> result = new ArrayList<>();
        for (Invoice item : invoices)
            if (item.issued.isBefore(cutoff) && balances.get(item.id).signum() > 0) result.add(item);
        result.sort(Comparator.comparing(r -> r.issued));
        return result;
    }

    static String ageDays(LocalDate issued, LocalDate today) {
        return String.valueOf(ChronoUnit.DAYS.between(issued, today));
    }

    static String issueDate(LocalDate issued) {
        return FULL.format(issued);
    }

    static String ageLabel(LocalDate issued, LocalDate today) {
        return ageDays(issued, today) + " days old · " + issueDate(issued);
    }

    static String money(BigDecimal amount) {
        BigDecimal rounded = amount.setScale(2, RoundingMode.HALF_UP);
        StringBuilder out = new StringBuilder(rounded.abs().toPlainString());
        for (int pos = out.indexOf(".") - 3; pos > 0; pos -= 2) out.insert(pos, ',');
        return (rounded.signum() < 0 ? "₹-" : "₹") + out;
    }

    static final class Invoice {
        final String id, vendor, number, amount;
        final LocalDate issued;
        Invoice(String id, String vendor, String number, String amount, LocalDate issued) {
            this.id = id;
            this.vendor = vendor;
            this.number = number;
            this.amount = amount;
            this.issued = issued;
        }
    }
}
