package app.vendorflow.widget;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Same balance, vendor eligibility and seven-day window as Main's bal/renderVendorDues. */
final class Ledger {
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMM", Locale.ENGLISH);
    private static final DateTimeFormatter FULL = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);
    private final Map<String, BigDecimal> balances = new HashMap<>();
    private final Map<String, String> names = new HashMap<>();
    private final List<Reminder> invoices = new ArrayList<>();

    void vendor(String id, String name, String opening) {
        names.put(id, name);
        balances.put(id, new BigDecimal(opening));
    }

    void invoice(String id, String number, String amount, boolean paid, String due) {
        BigDecimal value = new BigDecimal(amount);
        if (!balances.containsKey(id)) return;
        balances.put(id, balances.get(id).add(value));
        if (paid || due.length() < 10) return;
        invoices.add(new Reminder(id, names.get(id), number, money(value), LocalDate.parse(due.substring(0, 10))));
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

    List<Reminder> reminders(LocalDate today) {
        LocalDate limit = today.plusDays(7);
        List<Reminder> result = new ArrayList<>();
        for (Reminder item : invoices)
            if (!item.due.isAfter(limit) && balances.get(item.id).signum() > 0) result.add(item);
        result.sort(Comparator.comparing(r -> r.due));
        return result;
    }

    static String dueLabel(LocalDate date, LocalDate today) {
        if (date.equals(today)) return "Due today";
        String day = (date.getYear() == today.getYear() ? DATE : FULL).format(date);
        return (date.isBefore(today) ? "Overdue · " : "Due ") + day;
    }

    static String money(BigDecimal amount) {
        BigDecimal rounded = amount.setScale(2, RoundingMode.HALF_UP);
        StringBuilder out = new StringBuilder(rounded.abs().toPlainString());
        for (int pos = out.indexOf(".") - 3; pos > 0; pos -= 2) out.insert(pos, ',');
        return (rounded.signum() < 0 ? "₹-" : "₹") + out;
    }

    static final class Reminder {
        final String id, vendor, number, amount;
        final LocalDate due;
        Reminder(String id, String vendor, String number, String amount, LocalDate due) {
            this.id = id;
            this.vendor = vendor;
            this.number = number;
            this.amount = amount;
            this.due = due;
        }
    }
}
