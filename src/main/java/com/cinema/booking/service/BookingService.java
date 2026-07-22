package com.cinema.booking.service;

import com.cinema.booking.dto.BookingRequest;
import com.cinema.booking.entity.*;
import com.cinema.booking.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class BookingService {

    @Autowired
    private BookingRepository bookingRepository;
    @Autowired
    private ShowtimeRepository showtimeRepository;
    @Autowired
    private SeatRepository seatRepository;
    @Autowired
    private UserRepository userRepository;

    @Transactional
    public Booking createBooking(Long userId, BookingRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng"));

        Showtime showtime = showtimeRepository.findById(request.getShowtimeId())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy suất chiếu"));

        // Validate: suất chiếu không được đã kết thúc
        if (showtime.getStartTime().isBefore(LocalDateTime.now())) {
            throw new RuntimeException("Suất chiếu này đã diễn ra, không thể đặt vé");
        }

        List<Seat> seats = seatRepository.findAllById(request.getSeatIds());
        if (seats.size() != request.getSeatIds().size()) {
            throw new RuntimeException("Một hoặc nhiều ghế không hợp lệ");
        }

        // Validate: tất cả ghế phải thuộc phòng chiếu của suất chiếu
        Long roomId = showtime.getRoom().getId();
        boolean wrongRoom = seats.stream()
                .anyMatch(s -> !s.getRoom().getId().equals(roomId));
        if (wrongRoom) {
            throw new RuntimeException("Ghế không thuộc phòng chiếu của suất chiếu này");
        }

        // Validate: kiểm tra ghế đã bị đặt (chống race condition)
        Set<Long> requestedSeatIds = request.getSeatIds().stream().collect(Collectors.toSet());
        boolean alreadyBooked = bookingRepository.existsBookedSeatsForShowtime(
                showtime.getId(), requestedSeatIds);
        if (alreadyBooked) {
            throw new RuntimeException("Một hoặc nhiều ghế bạn chọn đã được đặt. Vui lòng chọn ghế khác");
        }

        // Tính tổng tiền
        double totalAmount = seats.stream().mapToDouble(seat ->
                "VIP".equalsIgnoreCase(seat.getType())
                        ? showtime.getBasePrice() * 1.5
                        : showtime.getBasePrice()
        ).sum();

        Booking booking = Booking.builder()
                .user(user)
                .showtime(showtime)
                .bookingTime(LocalDateTime.now())
                .totalAmount(totalAmount)
                .status("PENDING")
                .build();

        List<BookingTicket> tickets = seats.stream().map(seat ->
                BookingTicket.builder()
                        .booking(booking)
                        .seat(seat)
                        .price("VIP".equalsIgnoreCase(seat.getType())
                                ? showtime.getBasePrice() * 1.5
                                : showtime.getBasePrice())
                        .build()
        ).collect(Collectors.toList());

        booking.setTickets(tickets);
        return bookingRepository.save(booking);
    }

    @Transactional
    public Booking cancelBooking(Long bookingId, Long userId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn đặt vé"));

        // Kiểm tra quyền sở hữu
        if (!booking.getUser().getId().equals(userId)) {
            throw new RuntimeException("Bạn không có quyền hủy đơn đặt vé này");
        }

        if ("CANCELLED".equals(booking.getStatus())) {
            throw new RuntimeException("Đơn đặt vé đã bị hủy trước đó");
        }

        if ("PAID".equals(booking.getStatus())) {
            throw new RuntimeException("Vé đã thanh toán không thể hủy. Vui lòng liên hệ quản lý");
        }

        // Kiểm tra: chỉ cho hủy nếu suất chiếu còn ít nhất 30 phút nữa
        if (booking.getShowtime().getStartTime().isBefore(LocalDateTime.now().plusMinutes(30))) {
            throw new RuntimeException("Không thể hủy vé khi còn dưới 30 phút trước suất chiếu");
        }

        booking.setStatus("CANCELLED");
        return bookingRepository.save(booking);
    }

    public List<Booking> getMyBookings(Long userId) {
        return bookingRepository.findByUserIdOrderByBookingTimeDesc(userId);
    }

    public Booking getBookingById(Long bookingId, Long userId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn đặt vé"));
        if (!booking.getUser().getId().equals(userId)) {
            throw new RuntimeException("Bạn không có quyền xem đơn đặt vé này");
        }
        return booking;
    }
}
